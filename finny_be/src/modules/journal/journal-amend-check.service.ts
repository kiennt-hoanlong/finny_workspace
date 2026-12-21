import {
  EJournalEntryKind,
  EJournalEntryStatus,
  EPermissionAction,
  IJournalAmendCheck,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { calendarDateOf } from '../../common/rules/calendar';
import { PrismaService } from '../../database/prisma.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { JournalAccessService, seesPayroll } from './journal-access.service';
import { IAmendFacts, IReversalYear, composeAmendCheck } from './journal-amend.rules';
import { journalEntryErrors } from './journal-entry.errors';
import { maskEntryDescription } from './journal-payroll.rules';
import { IPostingPeriod, LedgerCatalogService } from './ledger-catalog.service';

type TTx = Prisma.TransactionClient;

/** What the blockers of route 3.1 read of the entry itself. */
export interface IAmendTarget {
  id: string;
  status: EJournalEntryStatus;
  kind: EJournalEntryKind;
  periodId: string;
  fiscalYearId: string;
  sourceDocumentId: string | null;
}

export const AMEND_TARGET_SELECT = {
  id: true,
  status: true,
  kind: true,
  periodId: true,
  fiscalYearId: true,
  sourceDocumentId: true,
} satisfies Prisma.JournalEntrySelect;

/**
 * Whether a posted entry may be amended, cancelled or reversed now (QT-21, QT-24.1, QT-25), the
 * question of route 3.1 asked again by each write of G3 under its locks.
 */
@Injectable()
export class JournalAmendCheckService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: JournalAccessService,
    private readonly catalog: LedgerCatalogService,
  ) {}

  /** Route 3.1 (chốt 6a A3): for whoever may amend or reverse; nothing is locked. */
  async check(
    user: IAuthUser,
    id: string,
    audit: IAuditContext,
    path: string,
  ): Promise<IJournalAmendCheck> {
    const companyId = workingCompanyOf(user);
    const access = await this.access.read(user.id, companyId);
    await this.access.assertAnyCell(
      access,
      [EPermissionAction.AmendPosted, EPermissionAction.Post],
      audit,
      path,
    );
    const entry = await this.prisma.journalEntry.findFirst({
      where: { id, companyId },
      select: { ...AMEND_TARGET_SELECT, entryNumber: true, origin: true, description: true },
    });
    if (entry === null) {
      throw journalEntryErrors.notFound();
    }
    const facts = await this.readFacts(this.prisma, companyId, entry, null);
    // The description of a payroll entry is pay: hidden from who may not see it (QT-59 d).
    const description = maskEntryDescription(entry, { canSeePayroll: seesPayroll(access) }) ?? '';
    return composeAmendCheck(facts, { entryNumber: entry.entryNumber, description });
  }

  /**
   * What decides the blockers. A write passes the period of the entry it read under its lock;
   * route 3.1 reads it as it is.
   */
  async readFacts(
    db: TTx,
    companyId: string,
    entry: IAmendTarget,
    lockedPeriod: IPostingPeriod | null,
  ): Promise<IAmendFacts> {
    const [yearPeriods, pendingReversal] = await Promise.all([
      this.catalog.readYearPeriods(db, companyId, entry.fiscalYearId),
      db.journalEntry.findFirst({
        where: { companyId, reversesEntryId: entry.id, status: EJournalEntryStatus.Draft },
        select: { id: true },
      }),
    ]);
    const period = lockedPeriod ?? yearPeriods.find(({ id }) => id === entry.periodId);
    if (period === undefined) {
      throw new Error(`The period of entry ${entry.id} is not of its fiscal year`);
    }
    return {
      status: entry.status,
      kind: entry.kind,
      hasSourceDocument: entry.sourceDocumentId !== null,
      period,
      pendingReversalId: pendingReversal?.id ?? null,
      yearPeriods,
      reversalYear: await this.findReversalYear(db, companyId, period.fiscalYear, yearPeriods),
    };
  }

  /**
   * QT-24.1: a reversal goes to the year of its original while the financial statements of that
   * year are not issued, else to the year it is found in, today's (M-11). `id` is `null` when the
   * company has no fiscal year holding today.
   */
  async findReversalYear(
    db: TTx,
    companyId: string,
    original: Pick<IPostingPeriod['fiscalYear'], 'id' | 'year' | 'statementsIssuedOn'>,
    originalPeriods?: readonly IPostingPeriod[],
  ): Promise<IReversalYear> {
    if (original.statementsIssuedOn === null) {
      const periods =
        originalPeriods ?? (await this.catalog.readYearPeriods(db, companyId, original.id));
      return { id: original.id, year: original.year, periods };
    }
    const today = calendarDateOf(new Date());
    const { period } = await this.catalog.findPeriodByDate(db, companyId, today);
    if (period === null) {
      return { id: null, year: Number(today.slice(0, 4)), periods: [] };
    }
    const { id, year } = period.fiscalYear;
    return { id, year, periods: await this.catalog.readYearPeriods(db, companyId, id) };
  }
}
