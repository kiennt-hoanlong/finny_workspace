import {
  ADMIN_LIST_PAGE_SIZE,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EDiscrepancyStatus,
  ERunDiscrepancyList,
  IAccountingOverviewReconciliation,
  IOpenDiscrepancyGroup,
  IOpenDiscrepancyListQuery,
  IReconciliationRun,
  IReconciliationRunDetail,
  IReconciliationRunDetailQuery,
  IReconciliationRunListQuery,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { detectDocumentType } from '../../storage/document-type';
import { FileStorageService } from '../../storage/file-storage.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { composeDiscrepancyKey } from './balance-comparison.rules';
import { reconciliationErrors } from './balance-reconciliation.errors';
import { composeStartedRange } from './balance-reconciliation.rules';
import {
  DISCREPANCY_PERIOD_SELECT,
  GROUP_RUN_SELECT,
  LINE_SELECT,
  mergeLines,
  RUN_SELECT,
  TLineRow,
  toDiscrepancy,
  toDiscrepancyPeriod,
  toOpenGroup,
  toRun,
} from './balance-reconciliation.view';
import { JournalAccessService, seesPayroll } from './journal-access.service';
import { IJournalAttachmentFile } from './journal-attachments.service';

const { Open } = EDiscrepancyStatus;

/** Of a workbook, which a browser does not show: it saves the file. */
const UNSHOWN_CONTENT_TYPE = 'application/octet-stream';

/**
 * QT-58: the open lines of one period, account and party are one row, shown by the line of the
 * newest run. The tab counts these rows, and so does the "Kế toán" page.
 */
const newestOpenLines = (companyId: string): Prisma.Sql => Prisma.sql`
  SELECT DISTINCT ON ("open"."periodId", "open"."accountId", "open"."partyKey") "open"."id"
  FROM "balance_discrepancies" AS "open"
  JOIN "balance_reconciliation_runs" AS "found_by" ON "found_by"."id" = "open"."runId"
  WHERE "open"."companyId" = ${companyId} AND "open"."status"::text = ${Open}
  ORDER BY "open"."periodId", "open"."accountId", "open"."partyKey",
    "found_by"."startedAt" DESC, "open"."id"`;

/**
 * "Che dòng lương" (UC 4.13): what someone who does not see pay gets as one row, the lines of the
 * employees of one period and account. Each run has its own; the open ones are already one line for
 * each employee, of whichever run is the newest.
 */
const EMPLOYEES_OF_A_RUN = Prisma.sql`concat_ws('|', "line"."runId", "line"."periodId", "line"."accountId")`;
const EMPLOYEES_STILL_OPEN = Prisma.sql`concat_ws('|', "line"."periodId", "line"."accountId")`;

/** Which lines a table shows, on `"line"`, and what puts those of the employees in one row. */
interface ITableRows {
  condition: Prisma.Sql;
  employeesKey: Prisma.Sql;
}

const openRowsOf = (companyId: string): ITableRows => ({
  condition: Prisma.sql`"line"."id" IN (${newestOpenLines(companyId)})`,
  employeesKey: EMPLOYEES_STILL_OPEN,
});

/** The same value for the lines of one row. */
const rowKeyOf = ({ employeesKey }: ITableRows, seesPay: boolean): Prisma.Sql =>
  seesPay
    ? Prisma.sql`"line"."id"`
    : Prisma.sql`CASE WHEN "line"."employeeId" IS NULL THEN "line"."id" ELSE ${employeesKey} END`;

/** What the screens of UC 4.13 read (routes 7.1, 7.2, 7.3 and 7.7). Reading changes nothing. */
@Injectable()
export class BalanceReconciliationReadService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: JournalAccessService,
    private readonly storage: FileStorageService,
    private readonly auditLog: AuditLogService,
  ) {}

  /** Route 7.1: newest first. */
  async listRuns(
    user: IAuthUser,
    { page = 1, from, to, kind, status, openOnly }: IReconciliationRunListQuery,
  ): Promise<PaginatedResult<IReconciliationRun>> {
    const where: Prisma.BalanceReconciliationRunWhereInput = {
      companyId: workingCompanyOf(user),
      startedAt: { not: null, ...composeStartedRange(from, to) },
      kind,
      status,
      ...(openOnly === true ? { discrepancies: { some: { status: Open } } } : {}),
    };
    const [runs, total] = await Promise.all([
      this.prisma.balanceReconciliationRun.findMany({
        where,
        orderBy: [{ startedAt: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * ADMIN_LIST_PAGE_SIZE,
        take: ADMIN_LIST_PAGE_SIZE,
        select: RUN_SELECT,
      }),
      this.prisma.balanceReconciliationRun.count({ where }),
    ]);
    return this.toPage(runs.map(toRun), total, page);
  }

  /** A run as the list shows it: also the answer of a recalculation. */
  async readRun(companyId: string, id: string): Promise<IReconciliationRun> {
    return toRun(await this.findRun(companyId, id));
  }

  /** Route 7.2: a run with a page of the lines it found, or of those it closed. */
  async readRunDetail(
    user: IAuthUser,
    id: string,
    { list = ERunDiscrepancyList.Found, page = 1 }: IReconciliationRunDetailQuery,
  ): Promise<IReconciliationRunDetail> {
    const companyId = workingCompanyOf(user);
    const run = await this.findRun(companyId, id);
    const seesPay = await this.seesPay(user, companyId);
    const condition =
      list === ERunDiscrepancyList.Found
        ? Prisma.sql`"line"."runId" = ${id}`
        : Prisma.sql`"line"."closedByRunId" = ${id}`;
    const [found, periods] = await Promise.all([
      this.findRows({ condition, employeesKey: EMPLOYEES_OF_A_RUN }, page, seesPay),
      this.prisma.accountingPeriod.findMany({
        where: { companyId, balanceDiscrepancies: { some: { runId: id, status: Open } } },
        orderBy: { startDate: 'asc' },
        select: DISCREPANCY_PERIOD_SELECT,
      }),
    ]);
    const { items, meta } = this.toPage(
      found.rows.map((lines) => toDiscrepancy(mergeLines(lines), seesPay)),
      found.total,
      page,
    );
    return {
      ...toRun(run),
      closedDiscrepancyCount: run._count.closedDiscrepancies,
      openPeriods: periods.map(toDiscrepancyPeriod),
      discrepancies: { items, meta },
    };
  }

  /** Route 7.3: "Dòng chưa xử lý". */
  async listOpenGroups(
    user: IAuthUser,
    { page = 1 }: IOpenDiscrepancyListQuery,
  ): Promise<PaginatedResult<IOpenDiscrepancyGroup>> {
    const companyId = workingCompanyOf(user);
    const seesPay = await this.seesPay(user, companyId);
    const { rows, total } = await this.findRows(openRowsOf(companyId), page, seesPay);
    const firstRunOf = await this.findFirstRuns(companyId, rows);
    const groups = rows.map((lines) => {
      const row = mergeLines(lines);
      return toOpenGroup(row, firstRunOf(lines) ?? row.run, seesPay);
    });
    return this.toPage(groups, total, page);
  }

  /** What the "Kế toán" page shows: the last run that ended, and `meta.total` of route 7.3. */
  async readOverview(user: IAuthUser): Promise<IAccountingOverviewReconciliation> {
    const companyId = workingCompanyOf(user);
    const seesPay = await this.seesPay(user, companyId);
    const [lastRun, openDiscrepancyCount] = await Promise.all([
      this.prisma.balanceReconciliationRun.findFirst({
        where: { companyId, finishedAt: { not: null } },
        orderBy: { finishedAt: 'desc' },
        select: { kind: true, finishedAt: true },
      }),
      this.countRows(openRowsOf(companyId), seesPay),
    ]);
    const finishedAt = lastRun?.finishedAt ?? null;
    return {
      lastRun:
        lastRun === null || finishedAt === null
          ? null
          : { kind: lastRun.kind, finishedAt: finishedAt.toISOString() },
      openDiscrepancyCount,
    };
  }

  /** Route 7.7: an evidence file of a line. Every download is logged (data-design section 6). */
  async openAttachment(
    user: IAuthUser,
    discrepancyId: string,
    attachmentId: string,
    audit: IAuditContext,
  ): Promise<IJournalAttachmentFile> {
    const companyId = workingCompanyOf(user);
    const row = await this.prisma.balanceDiscrepancyAttachment.findFirst({
      where: { id: attachmentId, discrepancyId, discrepancy: { companyId } },
      select: {
        storedFile: { select: { id: true, storageKey: true, fileName: true } },
      },
    });
    if (row === null) {
      throw reconciliationErrors.attachmentNotFound();
    }
    const { id, storageKey, fileName } = row.storedFile;
    const bytes = await this.storage.read(storageKey);
    await this.prisma.$transaction((tx) =>
      this.auditLog.record(tx, audit, {
        action: EAuditAction.Export,
        objectType: EAuditObjectType.StoredFile,
        module: EAuditModule.Fin13,
        objectId: id,
        companyId,
        after: { discrepancyId, attachmentId, fileName },
      }),
    );
    return { bytes, fileName, contentType: detectDocumentType(bytes) ?? UNSHOWN_CONTENT_TYPE };
  }

  private async findRun(companyId: string, id: string) {
    const run = await this.prisma.balanceReconciliationRun.findFirst({
      where: { id, companyId, startedAt: { not: null } },
      select: RUN_SELECT,
    });
    if (run === null) {
      throw reconciliationErrors.runNotFound();
    }
    return run;
  }

  /**
   * A page of the rows of a table, each with the lines it shows, and how many rows there are: by
   * period, then account, the balance of the account itself before those of its parties. A row has
   * one line, but that of the employees of an account for someone who does not see pay: it has them
   * all, in no order that would tell whose they are.
   */
  private async findRows(
    table: ITableRows,
    page: number,
    seesPay: boolean,
  ): Promise<{ rows: TLineRow[][]; total: number }> {
    const [found, total] = await Promise.all([
      this.prisma.$queryRaw<{ lineIds: string[] }[]>`
        SELECT array_agg("line"."id" ORDER BY "line"."id") AS "lineIds"
        FROM "balance_discrepancies" AS "line"
        JOIN "accounting_periods" AS "period" ON "period"."id" = "line"."periodId"
        JOIN "accounts" AS "account" ON "account"."id" = "line"."accountId"
        LEFT JOIN "partners" AS "partner" ON "partner"."id" = "line"."partnerId"
        LEFT JOIN "employees" AS "employee" ON "employee"."id" = "line"."employeeId"
        WHERE ${table.condition}
        GROUP BY ${rowKeyOf(table, seesPay)}
        ORDER BY min("period"."startDate"), min("account"."code"),
          bool_or("line"."partyKey" <> '-'), min("partner"."code"),
          ${seesPay ? Prisma.sql`min("employee"."code"),` : Prisma.empty} min("line"."id")
        LIMIT ${ADMIN_LIST_PAGE_SIZE} OFFSET ${(page - 1) * ADMIN_LIST_PAGE_SIZE}`,
      this.countRows(table, seesPay),
    ]);
    const lines = await this.prisma.balanceDiscrepancy.findMany({
      where: { id: { in: found.flatMap(({ lineIds }) => lineIds) } },
      select: LINE_SELECT,
    });
    const byId = new Map(lines.map((line) => [line.id, line]));
    const rows = found.map(({ lineIds }) => lineIds.flatMap((id) => byId.get(id) ?? []));
    return { rows: rows.filter((row) => row.length > 0), total };
  }

  private async countRows(table: ITableRows, seesPay: boolean): Promise<number> {
    const [row] = await this.prisma.$queryRaw<{ total: number }[]>`
      SELECT count(DISTINCT ${rowKeyOf(table, seesPay)})::integer AS "total"
      FROM "balance_discrepancies" AS "line"
      WHERE ${table.condition}`;
    return row?.total ?? 0;
  }

  /** The oldest run with a line still open, for a row of the page. */
  private async findFirstRuns(
    companyId: string,
    rows: readonly TLineRow[][],
  ): Promise<(lines: readonly TLineRow[]) => TLineRow['run'] | undefined> {
    const open =
      rows.length === 0
        ? []
        : await this.prisma.balanceDiscrepancy.findMany({
            where: {
              companyId,
              status: Open,
              OR: rows.flatMap(([line, ...others]) => {
                if (line === undefined) {
                  return [];
                }
                const { periodId, accountId, partyKey } = line;
                return others.length === 0
                  ? { periodId, accountId, partyKey }
                  : { periodId, accountId, employeeId: { not: null } };
              }),
            },
            orderBy: { run: { startedAt: 'asc' } },
            select: GROUP_RUN_SELECT,
          });
    return (lines) => {
      const keys = new Set(lines.map(composeDiscrepancyKey));
      return open.find((line) => keys.has(composeDiscrepancyKey(line)))?.run;
    };
  }

  private async seesPay(user: IAuthUser, companyId: string): Promise<boolean> {
    return seesPayroll(await this.access.read(user.id, companyId));
  }

  private toPage<TItem>(items: TItem[], total: number, page: number): PaginatedResult<TItem> {
    return new PaginatedResult(items, total, { page, limit: ADMIN_LIST_PAGE_SIZE });
  }
}
