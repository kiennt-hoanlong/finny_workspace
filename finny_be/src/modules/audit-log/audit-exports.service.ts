import { Readable } from 'node:stream';
import {
  composePermissionCode,
  EAuditAction,
  EAuditExportStatus,
  EAuditModule,
  EAuditScreen,
  EPermissionAction,
  IAuditExport,
  IAuditExportCount,
  IAuditLogQuery,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { AuditExportStatus, Prisma } from '@prisma/client';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { isUniqueViolation } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import { FileStorageService } from '../../storage/file-storage.service';
import { PermissionsService } from '../access-control/permissions.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { AuditExportLimits } from './audit-export-limits';
import { AuditExportRunnerService } from './audit-export-runner.service';
import { auditExportErrors } from './audit-export.errors';
import { assertAuditLogQuery, composeAuditLogConditions } from './audit-log-query.rules';
import { AuditLogService } from './audit-log.service';
import { composeScreenEntry } from './screen-entry';

const VIEW_FIN21 = composePermissionCode(EAuditModule.Fin21, EPermissionAction.View);

const EXPORT_SELECT = {
  id: true,
  status: true,
  rowCount: true,
  heartbeatAt: true,
} satisfies Prisma.AuditExportSelect;

type TExportRow = Prisma.AuditExportGetPayload<{ select: typeof EXPORT_SELECT }>;

const toExport = ({ id, status, rowCount }: TExportRow): IAuditExport => ({ id, status, rowCount });

/** The filters as asked, without what pages and orders the list: a file holds every line. */
const filtersOf = (query: IAuditLogQuery): IAuditLogQuery => {
  const { page, limit, sort, direction, ...filters } = query;
  void [page, limit, sort, direction];
  return filters;
};

export interface IAuditExportFile {
  fileName: string;
  stream: Readable;
}

/**
 * "Xuất Excel" of the screen "Nhật ký truy cập" (FIN-21 UC-04). The screen counts, asks for an
 * export, asks how far it is and takes the file: four short calls, because a file of a million
 * lines takes longer to write than a call may last. Only whoever asked for an export sees it.
 */
@Injectable()
export class AuditExportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissions: PermissionsService,
    private readonly auditLog: AuditLogService,
    private readonly storage: FileStorageService,
    private readonly runner: AuditExportRunnerService,
    private readonly limits: AuditExportLimits,
  ) {}

  /** Steps 1 and 2: how many lines the file would hold, and the newest of them. */
  async count(user: IAuthUser, query: IAuditLogQuery): Promise<IAuditExportCount> {
    assertAuditLogQuery(query);
    return this.countLines(user.id, query, null);
  }

  /**
   * Step 3. Counted again up to the line the dialog counted to, so a request sent straight here
   * meets E1 and E3 too. A key sent again answers the export the first request made.
   */
  async create(
    user: IAuthUser,
    query: IAuditLogQuery,
    upToSeq: number,
    idempotencyKey: string | null,
  ): Promise<IAuditExport> {
    assertAuditLogQuery(query);
    const { count } = await this.countLines(user.id, query, upToSeq);
    if (count === 0) {
      throw auditExportErrors.empty();
    }
    if (count > this.limits.maxRows) {
      throw auditExportErrors.tooLarge();
    }
    const made = await this.insert(user, query, upToSeq, idempotencyKey);
    this.runner.wake();
    return toExport(made);
  }

  /** How far the export is. One whose process stopped while it was written has failed (E2). */
  async findOne(user: IAuthUser, id: string): Promise<IAuditExport> {
    const found = await this.prisma.auditExport.findFirst({
      where: { id, requestedById: user.id },
      select: EXPORT_SELECT,
    });
    if (!found) {
      throw auditExportErrors.notFound();
    }
    const staleBefore = new Date(Date.now() - this.limits.staleAfterMs);
    if (
      found.status === AuditExportStatus.RUNNING &&
      found.heartbeatAt !== null &&
      found.heartbeatAt < staleBefore
    ) {
      await this.prisma.auditExport.updateMany({
        where: { id, status: AuditExportStatus.RUNNING, heartbeatAt: { lt: staleBefore } },
        data: { status: AuditExportStatus.FAILED, finishedAt: new Date() },
      });
      return { ...toExport(found), status: EAuditExportStatus.Failed };
    }
    return toExport(found);
  }

  /**
   * Step 5: hands the file over. The line "Xuất" is written with the first handing over, in one
   * transaction with the mark of it, so a file taken twice at once or taken again after a broken
   * download leaves one line (QT-41); a line that cannot be written leaves the file where it is.
   */
  async openFile(user: IAuthUser, audit: IAuditContext, id: string): Promise<IAuditExportFile> {
    const found = await this.prisma.auditExport.findFirst({
      where: { id, requestedById: user.id },
      select: {
        status: true,
        rowCount: true,
        storageKey: true,
        fileName: true,
        filter: true,
        companyId: true,
      },
    });
    if (!found || found.status === AuditExportStatus.FAILED) {
      throw auditExportErrors.notFound();
    }
    if (found.status !== AuditExportStatus.READY || !found.storageKey || !found.fileName) {
      throw auditExportErrors.notReady();
    }
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.auditExport.updateMany({
        where: { id, deliveredAt: null },
        data: { deliveredAt: new Date() },
      });
      if (count === 0) {
        return;
      }
      await this.auditLog.record(
        tx,
        audit,
        composeScreenEntry(EAuditAction.Export, EAuditScreen.AuditLog, {
          module: EAuditModule.Fin21,
          companyId: found.companyId,
          after: { filter: found.filter, rowCount: found.rowCount },
        }),
      );
    });
    return { fileName: found.fileName, stream: this.storage.openRead(found.storageKey) };
  }

  /** At most `maxRows + 1` lines are counted: beyond that the answer is "too many" whatever it is. */
  private async countLines(
    userId: string,
    query: IAuditLogQuery,
    upToSeq: number | null,
  ): Promise<IAuditExportCount> {
    const viewed = await this.permissions.findCompaniesWithCell(this.prisma, [userId], VIEW_FIN21);
    const where = composeAuditLogConditions(query, [...(viewed.get(userId) ?? [])]);
    const upTo = upToSeq === null ? Prisma.empty : Prisma.sql`AND a."seq" <= ${upToSeq}`;
    const [{ total, newest }] = await this.prisma.$queryRaw<
      [{ total: bigint; newest: number | null }]
    >`
      SELECT COUNT(*) AS "total", MAX(t."seq") AS "newest"
      FROM (
        SELECT a."seq" FROM "audit_logs" a
        WHERE ${where} ${upTo}
        LIMIT ${this.limits.maxRows + 1}
      ) t`;
    return { count: Number(total), upToSeq: newest };
  }

  private async insert(
    user: IAuthUser,
    query: IAuditLogQuery,
    upToSeq: number,
    idempotencyKey: string | null,
  ): Promise<TExportRow> {
    try {
      return await this.prisma.auditExport.create({
        data: {
          requestedById: user.id,
          companyId: workingCompanyOf(user),
          filter: { ...filtersOf(query) },
          upToSeq,
          idempotencyKey,
        },
        select: EXPORT_SELECT,
      });
    } catch (error) {
      if (idempotencyKey === null || !isUniqueViolation(error)) {
        throw error;
      }
      return this.prisma.auditExport.findFirstOrThrow({
        where: { requestedById: user.id, idempotencyKey },
        select: EXPORT_SELECT,
      });
    }
  }
}
