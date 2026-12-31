import {
  EApiErrorCode,
  EApprovalBlockedAction,
  EApprovalRequestKind,
  EApprovalTargetType,
  EAuditAction,
  EAuditObjectType,
  ECompanyRole,
  ELockStatus,
  EStoredFilePurpose,
} from '@finny/shared';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { calendarDateOf } from '../../common/rules/calendar';
import { isForeignKeyViolation, uniqueViolationFields } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import { pauseBeforeRetry } from '../../database/retry';
import { UploadedFilesService } from '../../storage/uploaded-files.service';
import { PermissionsService } from '../access-control/permissions.service';
import { approvalRefusal } from '../approvals/approval-errors';
import { ApprovalsService } from '../approvals/approvals.service';
import { AuditLogService, ILastChange } from '../audit-log/audit-log.service';
import { describeChangeActor } from '../audit-log/change-actor';
import { WorkingCompanyService } from '../auth/working-company.service';
import { LINE_PERIOD_KEY, RUN_PERIOD_KEY } from '../journal/balance-reconciliation.rules';
import { CatalogueUsageService } from '../journal/catalogue-usage.service';
import { ledgerBusy } from '../journal/ledger-write.service';
import { UsersService } from '../users/users.service';
import { CreateFiscalYearDto } from './dto/create-fiscal-year.dto';
import { FiscalYearOptionalFieldsDto } from './dto/fiscal-year-fields';
import { UpdateFiscalYearDto } from './dto/update-fiscal-year.dto';
import {
  composeFirstPeriodMoveEntry,
  composeFiscalYearEntry,
  composeFiscalYearUpdateEntry,
} from './fiscal-year-audit';
import { fiscalYearRefusal } from './fiscal-year-errors';
import { FiscalYearNoticesService } from './fiscal-year-notices.service';
import { FiscalYearReadsService, workingCompanyOf } from './fiscal-year-reads.service';
import {
  composeFieldViolations,
  composePeriods,
  findEditViolations,
  findFirstPeriodRefusal,
  findOpeningViolations,
  findStatementsRefusal,
  IFieldViolation,
  ISpanViolation,
  isStatementsChangeAwaitingCeo,
  IStatements,
  IYearSpan,
  IYearViolation,
  needsFirstYearConfirmation,
} from './fiscal-year.rules';
import {
  FISCAL_YEAR_SELECT,
  fromDay,
  hasLockHistory,
  IFiscalYearDetailRow,
  toDay,
} from './fiscal-year.view';

const WRITE_SELECT = {
  ...FISCAL_YEAR_SELECT,
  taxNoticeFileId: true,
  fsFileId: true,
  _count: { select: { policyChoices: true } },
} as const satisfies Prisma.FiscalYearSelect;

type TWriteRow = Prisma.FiscalYearGetPayload<{ select: typeof WRITE_SELECT }>;

/** A year of the company with its place among the others, oldest first. */
interface ISibling extends IYearSpan {
  id: string;
}

/** What is read about the caller before the transaction, which may run again. */
interface ICaller {
  userId: string;
  /** As a notice names whoever filled the issue date. */
  name: string;
  companyId: string;
  companyName: string;
  /** QT-14.1 a: holds the chief accountant role at the working company. */
  isChiefAccountant: boolean;
  /** The day it is in Viet Nam. */
  today: string;
}

/** The columns of a year a form sets, dates as calendar days: what the audit log compares. */
interface IYearValues extends IYearSpan, IStatements {
  taxNoticeNo: string | null;
  taxNoticeDate: string | null;
  taxNoticeFileId: string | null;
}

/** What a saved year adds to its columns in the audit log. */
interface IYearExtras {
  firstPeriodStart: string | null;
  periodCount: number;
}

/** What making the periods of a year anew did, `discrepancyCount` lines deleted with the old ones. */
interface IRewrittenPeriods extends IYearExtras {
  discrepancyCount: number;
}

const toDayOrNull = (date: Date | null): string | null => (date === null ? null : toDay(date));
const fromDayOrNull = (day: string | null): Date | null => (day === null ? null : fromDay(day));

/** What Prisma names for the unique index on the company and the year: its columns, or itself. */
const YEAR_UNIQUE_TARGETS: ReadonlySet<string> = new Set([
  'year',
  'fiscal_years_companyId_year_key',
]);

const isYearTaken = (error: unknown): boolean =>
  uniqueViolationFields(error).some((field) => YEAR_UNIQUE_TARGETS.has(field));

/** The ends of the names of every foreign key to a period or to a year (`closedByPeriodId` too). */
const YEAR_REFERENCE_KEYS = ['eriodId_fkey', 'fiscalYearId_fkey'] as const;

const isYearReferenced = (error: unknown): boolean =>
  YEAR_REFERENCE_KEYS.some((key) => isForeignKeyViolation(error, key));

/** The foreign keys of what a reconciliation leaves at a period, cleared before the period goes. */
const RECONCILIATION_KEYS = [RUN_PERIOD_KEY, LINE_PERIOD_KEY] as const;

/** How often periods are taken away again while "Khóa kỳ" keeps being opened on them. */
const MAX_ATTEMPTS = 5;

/** The year of a deleted fiscal year, as its audit line kept it. */
const readYear = (before: Prisma.JsonValue | null): string => {
  if (before === null || typeof before !== 'object' || Array.isArray(before)) {
    return '';
  }
  return typeof before.year === 'number' ? String(before.year) : '';
};

const refuse = (violation: IYearViolation | null): void => {
  if (violation) {
    throw fiscalYearRefusal.rule(violation);
  }
};

/** Every wrong field at once (FIN-01 mục 6 dòng 8), then what is about the caller or a lock. */
const refuseAll = (span: ISpanViolation[], later: (IYearViolation | null)[]): void => {
  const [first, ...others]: IFieldViolation[] = composeFieldViolations(span, later);
  if (first) {
    throw fiscalYearRefusal.fields([first, ...others]);
  }
  later.forEach(refuse);
};

const valuesOf = (row: TWriteRow): IYearValues => ({
  year: row.year,
  startDate: toDay(row.startDate),
  endDate: toDay(row.endDate),
  taxNoticeNo: row.taxNoticeNo,
  taxNoticeDate: toDayOrNull(row.taxNoticeDate),
  taxNoticeFileId: row.taxNoticeFileId,
  fsIssuedOn: toDayOrNull(row.fsIssuedOn),
  fsFileId: row.fsFileId,
});

const toColumns = (
  values: IYearValues,
): Omit<Prisma.FiscalYearUncheckedCreateInput, 'companyId'> => ({
  ...values,
  startDate: fromDay(values.startDate),
  endDate: fromDay(values.endDate),
  taxNoticeDate: fromDayOrNull(values.taxNoticeDate),
  fsIssuedOn: fromDayOrNull(values.fsIssuedOn),
});

/** A field left out keeps the saved value; `null` clears it. */
const keep = <T>(asked: T | null | undefined, saved: T | null): T | null =>
  asked === undefined ? saved : asked;

/**
 * "Mở năm tài chính", "Sửa" and "Xóa" (FIN-02 UC 4.3). That the years of a company follow one
 * another depends on its other years, so every check and every write of one request runs in one
 * serializable transaction: a year opened while the last one is deleted cannot both pass (E04).
 * The unique index on the company and the year backs 5a (E03).
 */
@Injectable()
export class FiscalYearWritesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reads: FiscalYearReadsService,
    private readonly uploadedFiles: UploadedFilesService,
    private readonly permissions: PermissionsService,
    private readonly workingCompany: WorkingCompanyService,
    private readonly auditLog: AuditLogService,
    private readonly notices: FiscalYearNoticesService,
    private readonly users: UsersService,
    private readonly approvals: ApprovalsService,
    private readonly usage: CatalogueUsageService,
  ) {}

  /** UC 4.3 bước 4 to 6. */
  async create(
    dto: CreateFiscalYearDto,
    user: IAuthUser,
    context: IAuditContext,
  ): Promise<IFiscalYearDetailRow> {
    const caller = await this.readCaller(user);
    const span: IYearSpan = { year: dto.year, startDate: dto.startDate, endDate: dto.endDate };
    const saved = await this.saving(caller, dto.year, async (tx) => {
      const siblings = await this.findSiblings(tx, caller.companyId);
      const isFirstYear = siblings.length === 0;
      const firstPeriodStart = isFirstYear ? (dto.firstPeriodStart ?? span.startDate) : null;
      const noStatements: IStatements = { fsIssuedOn: null, fsFileId: null };
      refuseAll(findOpeningViolations(span, siblings, caller.companyName), [
        this.findFirstPeriodRefusal(firstPeriodStart, span, caller, null),
        this.findStatementsRefusal(dto, noStatements, span, caller),
      ]);
      const values: IYearValues = {
        ...span,
        taxNoticeNo: dto.taxNoticeNo ?? null,
        taxNoticeDate: dto.taxNoticeDate ?? null,
        taxNoticeFileId: dto.taxNoticeFileId ?? null,
        ...this.resolveStatements(dto, noStatements),
      };
      // Last of the checks on what was typed: the question of 5d is asked of a year that would save.
      this.assertConfirmed(dto, span, isFirstYear);
      await this.attachNewFiles(tx, values, null, caller);
      const { id } = await tx.fiscalYear.create({
        data: { companyId: caller.companyId, ...toColumns(values) },
        select: { id: true },
      });
      const periodCount = await this.writePeriods(tx, caller.companyId, id, span, firstPeriodStart);
      if (isFirstYear) {
        await this.writeFirstPeriod(tx, caller.companyId, firstPeriodStart);
      }
      const noticeIds = await this.recordIssueDate(tx, caller, values, null);
      await this.auditLog.record(tx, context, [
        composeFiscalYearEntry(EAuditAction.Create, { id, companyId: caller.companyId }, null, {
          ...values,
          firstPeriodStart,
          periodCount,
        }),
        ...(isFirstYear
          ? [composeFirstPeriodMoveEntry(caller.companyId, null, firstPeriodStart)]
          : []),
      ]);
      return { id, noticeIds };
    });
    this.notices.dispatch(saved.noticeIds);
    return this.reads.findOne(user, saved.id);
  }

  /** Luồng sửa 1 to 3. */
  async update(
    id: string,
    dto: UpdateFiscalYearDto,
    user: IAuthUser,
    context: IAuditContext,
  ): Promise<IFiscalYearDetailRow> {
    const caller = await this.readCaller(user);
    const noticeIds = await this.saving(caller, dto.year, async (tx) => {
      const row = await this.findOwn(tx, id, caller.companyId, dto.expectedUpdatedAt);
      const before = valuesOf(row);
      const isAwaitingCeo = isStatementsChangeAwaitingCeo({ asked: dto, saved: before });
      // A second change of the date or the file is refused where it is sent (FIN-21 4.9 1a).
      if (!isAwaitingCeo) {
        await this.assertNothingPending(tx, row, EApprovalBlockedAction.Update);
      }
      const span: IYearSpan = {
        year: dto.year ?? before.year,
        startDate: dto.startDate ?? before.startDate,
        endDate: dto.endDate ?? before.endDate,
      };
      const isSpanChanged =
        span.year !== before.year ||
        span.startDate !== before.startDate ||
        span.endDate !== before.endDate;
      const siblings = await this.findSiblings(tx, caller.companyId);
      const place = siblings.findIndex((sibling) => sibling.id === id);
      const neighbours = {
        previous: siblings[place - 1] ?? null,
        next: siblings[place + 1] ?? null,
      };
      const isFirstYear = neighbours.previous === null;
      // A first year whose company has no first period yet starts with its own first one.
      const savedFirst = isFirstYear
        ? ((await this.findFirstPeriod(tx, caller.companyId)) ?? before.startDate)
        : null;
      const firstPeriodStart =
        savedFirst === null
          ? null
          : (dto.firstPeriodStart ?? (isSpanChanged ? span.startDate : savedFirst));
      const isPeriodsChanged = isSpanChanged || firstPeriodStart !== savedFirst;
      // QT-15 c, QT-14.1 e, QT-93 h: checked first, a locked field takes no value but its own.
      if (isPeriodsChanged && (await this.isLockedByData(tx, row))) {
        throw fiscalYearRefusal.fieldLocked();
      }
      refuseAll(isSpanChanged ? findEditViolations(span, neighbours, caller.companyName) : [], [
        this.findFirstPeriodRefusal(firstPeriodStart, span, caller, {
          current: savedFirst,
          isSpanChanged,
        }),
        this.findStatementsRefusal(dto, before, span, caller),
      ]);
      const statements = this.resolveStatements(dto, before);
      const after: IYearValues = {
        ...span,
        taxNoticeNo: keep(dto.taxNoticeNo, before.taxNoticeNo),
        taxNoticeDate: keep(dto.taxNoticeDate, before.taxNoticeDate),
        taxNoticeFileId: keep(dto.taxNoticeFileId, before.taxNoticeFileId),
        // 3c: the date and the file in force stay until the CEO confirms the new ones.
        ...(isAwaitingCeo
          ? { fsIssuedOn: before.fsIssuedOn, fsFileId: before.fsFileId }
          : statements),
      };
      if (isSpanChanged) {
        this.assertConfirmed(dto, span, isFirstYear);
      }
      const requested = isAwaitingCeo
        ? await this.submitStatementsChange(tx, row, before, dto, caller, context)
        : [];
      const year = { id, companyId: caller.companyId };
      // Nothing to save: the row is left alone, so nobody is told the year changed meanwhile.
      if (
        !isPeriodsChanged &&
        composeFiscalYearUpdateEntry(year, { ...before }, { ...after }) === null
      ) {
        return requested;
      }
      await this.attachNewFiles(tx, after, before, caller);
      await tx.fiscalYear.update({ where: { id }, data: toColumns(after) });
      const { discrepancyCount, ...extras } = await this.rewritePeriods(tx, row, caller.companyId, {
        span,
        firstPeriodStart,
        isChanged: isPeriodsChanged,
      });
      const ids = await this.recordIssueDate(tx, caller, after, before);
      const entry = composeFiscalYearUpdateEntry(
        year,
        {
          ...before,
          firstPeriodStart: savedFirst,
          periodCount: row.periods.length,
          discrepancyCount,
        },
        { ...after, ...extras, discrepancyCount: 0 },
      );
      if (entry) {
        await this.auditLog.record(tx, context, [
          entry,
          ...(isPeriodsChanged && firstPeriodStart !== null && firstPeriodStart !== savedFirst
            ? [composeFirstPeriodMoveEntry(caller.companyId, savedFirst, firstPeriodStart)]
            : []),
        ]);
      }
      return [...requested, ...ids];
    });
    this.notices.dispatch(noticeIds);
    return this.reads.findOne(user, id);
  }

  /** Luồng sửa 4: QT-93 f, 4a, 4b, then the year goes with its periods (QT-16). */
  async remove(
    id: string,
    expectedUpdatedAt: string,
    user: IAuthUser,
    context: IAuditContext,
  ): Promise<void> {
    const companyId = workingCompanyOf(user);
    // Named by 4a, which may be told only once the transaction is over.
    let year = 0;
    const work = async (tx: Prisma.TransactionClient): Promise<void> => {
      const row = await this.findOwn(tx, id, companyId, expectedUpdatedAt);
      year = row.year;
      await this.assertNothingPending(tx, row, EApprovalBlockedAction.Delete);
      if (row._count.policyChoices > 0 || (await this.isLockedByData(tx, row))) {
        throw fiscalYearRefusal.hasData(row.year);
      }
      const siblings = await this.findSiblings(tx, companyId);
      const place = siblings.findIndex((sibling) => sibling.id === id);
      if (siblings[place - 1] && siblings[place + 1]) {
        throw fiscalYearRefusal.betweenYears();
      }
      const isFirstYear = place === 0;
      const savedFirst = isFirstYear ? await this.findFirstPeriod(tx, companyId) : null;
      const reconciliation = await this.usage.deleteReconciliationOfYear(tx, companyId, id);
      await tx.accountingPeriod.deleteMany({ where: { fiscalYearId: id } });
      await tx.fiscalYear.delete({ where: { id } });
      const newFirst = isFirstYear
        ? await this.moveFirstPeriod(tx, companyId, siblings[1] ?? null)
        : null;
      const deleted = composeFiscalYearEntry(
        EAuditAction.Delete,
        { id, companyId },
        {
          ...valuesOf(row),
          firstPeriodStart: savedFirst,
          periodCount: row.periods.length,
          ...reconciliation,
        },
        null,
      );
      await this.auditLog.record(
        tx,
        context,
        isFirstYear
          ? [deleted, composeFirstPeriodMoveEntry(companyId, savedFirst, newFirst)]
          : deleted,
      );
    };
    await this.replacingPeriods(work, () => fiscalYearRefusal.hasData(year));
  }

  /**
   * Runs the transaction of a save. Of two requests for one year at once, the unique index on the
   * company and the year refuses the second: 5a, for the year that request asked for. Any other
   * unique index is no rule of the screen: its error goes on as it is. A period that cannot be
   * taken away for its data locks the dates (QT-93 h).
   */
  private async saving<T>(
    caller: ICaller,
    year: number | undefined,
    work: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    try {
      return await this.replacingPeriods(work, fiscalYearRefusal.fieldLocked);
    } catch (error) {
      if (isYearTaken(error) && year !== undefined) {
        throw fiscalYearRefusal.rule({
          code: EApiErrorCode.FiscalYearTaken,
          mentions: [caller.companyName, String(year)],
        });
      }
      throw error;
    }
  }

  /**
   * `prisma.serializable` for a transaction that may delete periods. Data the checks do not know
   * of, or saved since they read, still holds a period or the year by its foreign key: that is
   * `refusal`, made out here because the violation has already broken the transaction. Any other
   * foreign key goes on as it is.
   *
   * A reconciliation is no data: "Khóa kỳ" was opened on a period after its runs were dealt with,
   * and the year is as empty as before. The transaction is run again, and deals with that one too.
   */
  private async replacingPeriods<T>(
    work: (tx: Prisma.TransactionClient) => Promise<T>,
    refusal: () => AppException,
  ): Promise<T> {
    for (let attempt = 1; ; attempt += 1) {
      try {
        return await this.prisma.serializable(work);
      } catch (error) {
        if (RECONCILIATION_KEYS.some((key) => isForeignKeyViolation(error, key))) {
          if (attempt === MAX_ATTEMPTS) {
            throw ledgerBusy();
          }
          await pauseBeforeRetry(attempt);
        } else if (isYearReferenced(error)) {
          throw refusal();
        } else {
          throw error;
        }
      }
    }
  }

  private async readCaller(user: IAuthUser): Promise<ICaller> {
    const companyId = workingCompanyOf(user);
    const [company, actor, isChiefAccountant] = await Promise.all([
      this.workingCompany.findById(companyId),
      this.users.findOne(user.id),
      this.permissions.holdsRole(user.id, companyId, ECompanyRole.ChiefAccountant),
    ]);
    return {
      userId: user.id,
      name: actor.name,
      companyId,
      companyName: company?.name ?? '',
      isChiefAccountant,
      today: calendarDateOf(new Date()),
    };
  }

  private async findSiblings(tx: Prisma.TransactionClient, companyId: string): Promise<ISibling[]> {
    const years = await tx.fiscalYear.findMany({
      where: { companyId },
      orderBy: { startDate: 'asc' },
      select: { id: true, year: true, startDate: true, endDate: true },
    });
    return years.map((year) => ({
      id: year.id,
      year: year.year,
      startDate: toDay(year.startDate),
      endDate: toDay(year.endDate),
    }));
  }

  /**
   * The year to change: one of another company is not found, one that is gone was deleted by
   * someone else, and one saved since the form read it is not overwritten. Both refusals name who
   * did it and when, from the audit log.
   */
  private async findOwn(
    tx: Prisma.TransactionClient,
    id: string,
    companyId: string,
    expectedUpdatedAt: string,
  ): Promise<TWriteRow> {
    const row = await tx.fiscalYear.findUnique({ where: { id }, select: WRITE_SELECT });
    if (!row) {
      throw await this.composeRemoved(tx, id, companyId);
    }
    if (row.companyId !== companyId) {
      throw new NotFoundException('Fiscal year not found');
    }
    if (row.updatedAt.getTime() !== Date.parse(expectedUpdatedAt)) {
      const { Update, Create } = EAuditAction;
      const line = await this.findLastChange(tx, id, companyId, [Update, Create]);
      throw fiscalYearRefusal.changed([
        String(row.year),
        ...(await this.describeActor(tx, line, row.updatedAt)),
      ]);
    }
    return row;
  }

  /** A year the log of the company saw deleted; an id it never saw is not found. */
  private async composeRemoved(
    tx: Prisma.TransactionClient,
    id: string,
    companyId: string,
  ): Promise<Error> {
    const line = await this.findLastChange(tx, id, companyId, [EAuditAction.Delete]);
    if (!line) {
      return new NotFoundException('Fiscal year not found');
    }
    return fiscalYearRefusal.removed([
      readYear(line.before),
      ...(await this.describeActor(tx, line, line.occurredAt)),
    ]);
  }

  private findLastChange(
    tx: Prisma.TransactionClient,
    objectId: string,
    companyId: string,
    actions: EAuditAction[],
  ): Promise<ILastChange | null> {
    return this.auditLog.findLastChange(tx, {
      objectType: EAuditObjectType.FiscalYear,
      objectId,
      companyId,
      actions,
    });
  }

  private describeActor(
    tx: Prisma.TransactionClient,
    line: ILastChange | null,
    fallback: Date,
  ): Promise<[string, string, string]> {
    return describeChangeActor(line, fallback, (change) =>
      this.permissions.findRoleOfChange(tx, change),
    );
  }

  /** "Kỳ đầu tiên dùng Finny" of the company. */
  private async findFirstPeriod(
    tx: Prisma.TransactionClient,
    companyId: string,
  ): Promise<string | null> {
    const company = await tx.company.findUnique({
      where: { id: companyId },
      select: { firstPeriodStart: true },
    });
    return toDayOrNull(company?.firstPeriodStart ?? null);
  }

  private async writeFirstPeriod(
    tx: Prisma.TransactionClient,
    companyId: string,
    firstPeriodStart: string | null,
  ): Promise<void> {
    const value = fromDayOrNull(firstPeriodStart);
    // Left alone when it stays: a new version of the company comes with a line of its own.
    await tx.company.updateMany({
      where: {
        id: companyId,
        ...(value === null
          ? { firstPeriodStart: { not: null } }
          : { OR: [{ firstPeriodStart: null }, { firstPeriodStart: { not: value } }] }),
      },
      data: { firstPeriodStart: value },
    });
  }

  /**
   * The first year is gone (issue #15): the oldest year left becomes the first one, the company
   * starts with its first period and none of its periods stays locked from the start. With no
   * year left the company has no first period. Answers the new first period.
   */
  private async moveFirstPeriod(
    tx: Prisma.TransactionClient,
    companyId: string,
    heir: ISibling | null,
  ): Promise<string | null> {
    if (heir) {
      const { count } = await tx.accountingPeriod.updateMany({
        where: { fiscalYearId: heir.id, isPreLocked: true },
        data: { status: ELockStatus.Open, isPreLocked: false },
      });
      if (count > 0) {
        await tx.fiscalYear.update({ where: { id: heir.id }, data: { status: ELockStatus.Open } });
      }
    }
    const firstPeriodStart = heir?.startDate ?? null;
    await this.writeFirstPeriod(tx, companyId, firstPeriodStart);
    return firstPeriodStart;
  }

  /** QT-14.1 a: about the period chosen, on the first year only; `saved` is set for an edit. */
  private findFirstPeriodRefusal(
    chosen: string | null,
    span: IYearSpan,
    { isChiefAccountant }: ICaller,
    saved: { current: string | null; isSpanChanged: boolean } | null,
  ): IYearViolation | null {
    if (chosen === null) {
      return null;
    }
    const { current, isSpanChanged } = saved ?? { current: null, isSpanChanged: true };
    return findFirstPeriodRefusal({ span, current, isSpanChanged, chosen, isChiefAccountant });
  }

  /** 5d, 5e1: an unusual first year is saved only once the caller has confirmed it. */
  private assertConfirmed(
    { isUnusualFirstYearConfirmed }: FiscalYearOptionalFieldsDto,
    span: IYearSpan,
    isFirstYear: boolean,
  ): void {
    if (isFirstYear && needsFirstYearConfirmation(span) && isUnusualFirstYearConfirmed !== true) {
      throw fiscalYearRefusal.confirmationRequired();
    }
  }

  /** Luồng sửa 3: 3a, 3b, and a file that stays. */
  private findStatementsRefusal(
    { fsIssuedOn, fsFileId }: FiscalYearOptionalFieldsDto,
    saved: IStatements,
    { endDate }: IYearSpan,
    { today }: ICaller,
  ): IYearViolation | null {
    return findStatementsRefusal({ asked: { fsIssuedOn, fsFileId }, saved, endDate, today });
  }

  /** Luồng sửa 3: the issue date and its file as the request leaves them, once checked. */
  private resolveStatements(
    { fsIssuedOn, fsFileId }: FiscalYearOptionalFieldsDto,
    saved: IStatements,
  ): IStatements {
    if (saved.fsIssuedOn !== null) {
      return { fsIssuedOn: saved.fsIssuedOn, fsFileId: saved.fsFileId ?? fsFileId ?? null };
    }
    if (fsIssuedOn == null && fsFileId != null) {
      throw new BadRequestException('fsFileId is sent with fsIssuedOn');
    }
    return {
      fsIssuedOn: fsIssuedOn ?? null,
      fsFileId: fsIssuedOn == null ? null : (fsFileId ?? null),
    };
  }

  /**
   * 3c (QT-87 c, QT-83): the new date and file wait in a request to the CEO; the year keeps its own
   * until then. Without the reason of the send dialog nothing is saved: the screen opens it first.
   * A new file is taken for the request now, so nobody else can take it meanwhile.
   */
  private async submitStatementsChange(
    tx: Prisma.TransactionClient,
    row: TWriteRow,
    saved: IStatements,
    dto: UpdateFiscalYearDto,
    caller: ICaller,
    context: IAuditContext,
  ): Promise<string[]> {
    if (dto.approvalReason === undefined) {
      // Nobody is asked to type the reason of a change that cannot be sent.
      const waiting = await this.approvals.findPending(tx, EApprovalTargetType.FiscalYear, [
        row.id,
      ]);
      throw waiting.length > 0
        ? approvalRefusal.alreadyPending(EApprovalTargetType.FiscalYear, String(row.year))
        : fiscalYearRefusal.needsApproval(row.year);
    }
    const asked: IStatements = {
      fsIssuedOn: dto.fsIssuedOn ?? saved.fsIssuedOn,
      fsFileId: dto.fsFileId ?? saved.fsFileId,
    };
    const isFileNew = asked.fsFileId !== null && asked.fsFileId !== saved.fsFileId;
    if (isFileNew && asked.fsFileId !== null) {
      const owner = {
        uploadedById: caller.userId,
        companyId: caller.companyId,
        purpose: EStoredFilePurpose.FiscalYearDocument,
      };
      if (!(await this.uploadedFiles.attach(tx, [asked.fsFileId], owner))) {
        throw fiscalYearRefusal.fileNotAttachable();
      }
    }
    const refs = await this.uploadedFiles.findRefs(
      tx,
      [saved.fsFileId, asked.fsFileId].filter((fileId): fileId is string => fileId !== null),
    );
    const nameOf = (fileId: string | null): string | null =>
      refs.find((ref) => ref.id === fileId)?.fileName ?? null;
    return this.approvals.submit(
      tx,
      {
        kind: EApprovalRequestKind.FsIssueDateChange,
        companyId: caller.companyId,
        targetType: EApprovalTargetType.FiscalYear,
        targetKey: row.id,
        targetLabel: String(row.year),
        changes: [
          ...(asked.fsIssuedOn === saved.fsIssuedOn
            ? []
            : [{ field: 'fsIssuedOn', before: saved.fsIssuedOn, after: asked.fsIssuedOn }]),
          ...(isFileNew
            ? [{ field: 'fsFile', before: nameOf(saved.fsFileId), after: nameOf(asked.fsFileId) }]
            : []),
        ],
        data: { ...asked },
        reason: dto.approvalReason,
        evidenceFileIds: dto.evidenceFileIds ?? [],
        requesterId: caller.userId,
      },
      context,
    );
  }

  /** QT-93 f: while a change of the issue date or the file waits, the whole year is locked. */
  private async assertNothingPending(
    tx: Prisma.TransactionClient,
    { id, year }: Pick<TWriteRow, 'id' | 'year'>,
    action: EApprovalBlockedAction,
  ): Promise<void> {
    const pending = await this.approvals.findPending(tx, EApprovalTargetType.FiscalYear, [id]);
    if (pending.length > 0) {
      throw approvalRefusal.targetLocked(EApprovalTargetType.FiscalYear, String(year), action);
    }
  }

  /** A file the year did not hold before: the caller uploaded it and nothing holds it. */
  private async attachNewFiles(
    tx: Prisma.TransactionClient,
    after: IYearValues,
    before: IYearValues | null,
    caller: ICaller,
  ): Promise<void> {
    // One file is the notice or the statements, never both, whichever it was before.
    if (after.taxNoticeFileId !== null && after.taxNoticeFileId === after.fsFileId) {
      throw fiscalYearRefusal.fileNotAttachable();
    }
    const held = new Set([before?.taxNoticeFileId, before?.fsFileId]);
    const added = [after.taxNoticeFileId, after.fsFileId].filter(
      (fileId): fileId is string => fileId !== null && !held.has(fileId),
    );
    const owner = {
      uploadedById: caller.userId,
      companyId: caller.companyId,
      purpose: EStoredFilePurpose.FiscalYearDocument,
    };
    if (added.length > 0 && !(await this.uploadedFiles.attach(tx, added, owner))) {
      throw fiscalYearRefusal.fileNotAttachable();
    }
  }

  /** QT-14, QT-14.1 c. Answers how many periods the year has. */
  private async writePeriods(
    tx: Prisma.TransactionClient,
    companyId: string,
    fiscalYearId: string,
    span: IYearSpan,
    firstPeriodStart: string | null,
  ): Promise<number> {
    const periods = composePeriods(span, firstPeriodStart);
    await tx.accountingPeriod.createMany({
      data: periods.map(({ number, startDate, endDate, isPreLocked }) => ({
        companyId,
        fiscalYearId,
        number,
        startDate: fromDay(startDate),
        endDate: fromDay(endDate),
        status: isPreLocked ? ELockStatus.Locked : ELockStatus.Open,
        isPreLocked,
      })),
    });
    return periods.length;
  }

  /** QT-15 c, QT-16 a: a period of the year was locked once, or the books have an entry of it. */
  private async isLockedByData(tx: Prisma.TransactionClient, row: TWriteRow): Promise<boolean> {
    return hasLockHistory(row) || (await this.usage.yearHasEntry(tx, row.companyId, row.id));
  }

  /**
   * Luồng sửa 1: new dates, or a new first period, make the periods anew. No period of the year
   * has a lock history or an entry then (QT-15 c), so none that was ever used is touched.
   */
  private async rewritePeriods(
    tx: Prisma.TransactionClient,
    row: TWriteRow,
    companyId: string,
    change: { span: IYearSpan; firstPeriodStart: string | null; isChanged: boolean },
  ): Promise<IRewrittenPeriods> {
    const { span, firstPeriodStart, isChanged } = change;
    if (!isChanged) {
      return { firstPeriodStart, periodCount: row.periods.length, discrepancyCount: 0 };
    }
    const discrepancyCount = await this.usage.clearReconciliationOfYear(tx, companyId, row.id);
    await tx.accountingPeriod.deleteMany({ where: { fiscalYearId: row.id } });
    await tx.fiscalYear.update({ where: { id: row.id }, data: { status: ELockStatus.Open } });
    const periodCount = await this.writePeriods(tx, companyId, row.id, span, firstPeriodStart);
    if (firstPeriodStart !== null) {
      await this.writeFirstPeriod(tx, companyId, firstPeriodStart);
    }
    return { firstPeriodStart, periodCount, discrepancyCount };
  }

  /** QT-84, QT-87 a: the first issue date of the year is reported to the CEO. */
  private async recordIssueDate(
    tx: Prisma.TransactionClient,
    caller: ICaller,
    after: IYearValues,
    before: IYearValues | null,
  ): Promise<string[]> {
    if (after.fsIssuedOn === null || (before?.fsIssuedOn ?? null) !== null) {
      return [];
    }
    return this.notices.recordIssueDateFilled(tx, {
      companyId: caller.companyId,
      companyName: caller.companyName,
      actorId: caller.userId,
      actorName: caller.name,
      filledAt: new Date(),
      year: after.year,
    });
  }
}
