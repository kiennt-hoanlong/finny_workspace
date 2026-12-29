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
import { fromDateColumn } from '../../database/date-column';
import { PrismaService } from '../../database/prisma.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { JournalAccessService, seesPayroll } from './journal-access.service';
import { IAmendFacts, IReversalPeriods, composeAmendCheck } from './journal-amend.rules';
import { JournalEntryChangesService } from './journal-entry-changes.service';
import { journalEntryErrors } from './journal-entry.errors';
import { maskEntryDescription } from './journal-payroll.rules';
import { IPostingPeriod, LedgerCatalogService } from './ledger-catalog.service';

type TTx = Prisma.TransactionClient;

/** What the blockers of route 3.1 read of the entry itself. */
export interface IAmendTarget {
  id: string;
  status: EJournalEntryStatus;
  kind: EJournalEntryKind;
  postingDate: Date;
  periodId: string;
  fiscalYearId: string;
  sourceDocumentId: string | null;
}

export const AMEND_TARGET_SELECT = {
  id: true,
  status: true,
  kind: true,
  postingDate: true,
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
    private readonly changes: JournalEntryChangesService,
  ) {}

  /**
   * Route 3.1 (chốt 6a A3): for whoever may amend or reverse; nothing is locked. Asked with the
   * version the page read, an entry changed since is told as such before any blocker (UC 4.5 4b).
   */
  async check(
    user: IAuthUser,
    id: string,
    version: number | undefined,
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
      select: {
        ...AMEND_TARGET_SELECT,
        companyId: true,
        version: true,
        entryNumber: true,
        origin: true,
        description: true,
      },
    });
    if (entry === null) {
      throw journalEntryErrors.notFound();
    }
    if (version !== undefined) {
      await this.changes.assertUnchanged(this.prisma, entry, version, user.id);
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
      postingDate: fromDateColumn(entry.postingDate),
      pendingReversalId: pendingReversal?.id ?? null,
      yearPeriods,
      reversalPeriods: await this.readReversalPeriods(db, companyId, period, yearPeriods),
    };
  }

  /**
   * QT-24.1: a reversal goes to the year of its original while the financial statements of that
   * year are not issued, else to any open period of the company (UC 4.5 1f).
   */
  private async readReversalPeriods(
    db: TTx,
    companyId: string,
    { fiscalYear }: IPostingPeriod,
    yearPeriods: readonly IPostingPeriod[],
  ): Promise<IReversalPeriods> {
    return fiscalYear.statementsIssuedOn === null
      ? { fiscalYear, periods: yearPeriods }
      : { fiscalYear: null, periods: await this.catalog.readCompanyPeriods(db, companyId) };
  }
}
