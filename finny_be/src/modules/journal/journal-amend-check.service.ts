import {
  EJournalEntryKind,
  EJournalEntryOrigin,
  EJournalEntryStatus,
  EPayrollImportStatus,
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
import { JournalAccessService } from './journal-access.service';
import {
  IAmendFacts,
  IReversalPeriods,
  ITakenNumber,
  TCancelledImport,
  composeAmendCheck,
} from './journal-amend.rules';
import { JournalEntryChangesService } from './journal-entry-changes.service';
import { journalEntryErrors } from './journal-entry.errors';
import { JournalNumberingService } from './journal-numbering.service';
import { payMonthOf } from './journal-payroll.rules';
import { IPostingPeriod, LedgerCatalogService } from './ledger-catalog.service';
import { PayrollImportPaidService } from './payroll-import-paid.service';
import { toSalaryMonth } from './payroll-import.view';
import { uniqueIds } from './unique-ids';

type TTx = Prisma.TransactionClient;

/**
 * The entry a reversal turns around. While it is reversed neither its posting date nor its number
 * moves; another entry may take the number, and the import it is of may be cancelled.
 */
interface IReversedEntry {
  id: string;
  entryNumber: string | null;
  origin: EJournalEntryOrigin;
  postingDate: Date;
  documentDate: Date | null;
  documentTypeId: string | null;
  documentCycleKey: string | null;
  documentNumber: string | null;
  lines: { partnerId: string | null }[];
  payrollImport: { status: EPayrollImportStatus; salaryMonth: Date } | null;
  entryImport: { cancelledAt: Date | null; storedFile: { fileName: string } } | null;
  payrollSourceMonth: Date | null;
}

/** What the blockers of route 3.1 read of the entry itself. */
export interface IAmendTarget {
  id: string;
  status: EJournalEntryStatus;
  kind: EJournalEntryKind;
  postingDate: Date;
  periodId: string;
  fiscalYearId: string;
  sourceDocumentId: string | null;
  /** Of a reversal; `null` on any other entry. */
  reversesEntry: IReversedEntry | null;
}

export const AMEND_TARGET_SELECT = {
  id: true,
  status: true,
  kind: true,
  postingDate: true,
  periodId: true,
  fiscalYearId: true,
  sourceDocumentId: true,
  reversesEntry: {
    select: {
      id: true,
      entryNumber: true,
      origin: true,
      postingDate: true,
      documentDate: true,
      documentTypeId: true,
      documentCycleKey: true,
      documentNumber: true,
      lines: { select: { partnerId: true } },
      payrollImport: { select: { status: true, salaryMonth: true } },
      entryImport: { select: { cancelledAt: true, storedFile: { select: { fileName: true } } } },
      payrollSourceMonth: true,
    },
  },
} satisfies Prisma.JournalEntrySelect;

const findCancelledImport = ({
  entryNumber,
  payrollImport,
  entryImport,
}: IReversedEntry): TCancelledImport | null => {
  if (payrollImport?.status === EPayrollImportStatus.Cancelled) {
    return { entryNumber, salaryMonth: toSalaryMonth(payrollImport.salaryMonth) };
  }
  const isCancelled = entryImport !== null && entryImport.cancelledAt !== null;
  return isCancelled ? { entryNumber, fileName: entryImport.storedFile.fileName } : null;
};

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
    private readonly numbering: JournalNumberingService,
    private readonly changes: JournalEntryChangesService,
    private readonly payments: PayrollImportPaidService,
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
      },
    });
    if (entry === null) {
      throw journalEntryErrors.notFound();
    }
    if (version !== undefined) {
      await this.changes.assertUnchanged(this.prisma, entry, version, user.id);
    }
    return composeAmendCheck(await this.readFacts(this.prisma, companyId, entry, null));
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
    const [yearPeriods, pendingReversal, takenNumber, paidAgain] = await Promise.all([
      this.catalog.readYearPeriods(db, companyId, entry.fiscalYearId),
      db.journalEntry.findFirst({
        where: { companyId, reversesEntryId: entry.id, status: EJournalEntryStatus.Draft },
        select: { id: true },
      }),
      entry.reversesEntry === null
        ? null
        : this.findTakenNumber(db, companyId, entry.reversesEntry),
      entry.reversesEntry === null ? null : this.findPaidAgain(db, companyId, entry.reversesEntry),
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
      originalDate:
        entry.reversesEntry === null ? null : fromDateColumn(entry.reversesEntry.postingDate),
      takenNumber,
      cancelledImport:
        entry.reversesEntry === null ? null : findCancelledImport(entry.reversesEntry),
      paidAgain,
      pendingReversalId: pendingReversal?.id ?? null,
      yearPeriods,
      reversalPeriods: await this.readReversalPeriods(db, companyId, period, yearPeriods),
    };
  }

  /**
   * The number of a reversed entry is free when it was typed (QT-09 c): the entry made again takes
   * it, and one of other partners stands beside it. A write reads this under the lock of the books,
   * where no other posting takes one.
   */
  private async findTakenNumber(
    db: TTx,
    companyId: string,
    original: IReversedEntry,
  ): Promise<ITakenNumber | null> {
    const { id, entryNumber, origin, documentDate, lines } = original;
    const { documentTypeId, documentCycleKey, documentNumber } = original;
    if (documentTypeId === null || documentCycleKey === null || documentNumber === null) {
      return null;
    }
    const { takenBy } = await this.numbering.findNumberUse(db, companyId, {
      entryId: id,
      origin,
      documentDate: documentDate === null ? null : fromDateColumn(documentDate),
      documentTypeId,
      cycleKey: documentCycleKey,
      documentNumber,
      partnerIds: uniqueIds(lines.map(({ partnerId }) => partnerId)),
    });
    return takenBy && { documentNumber, entryNumber, holderNumber: takenBy.entryNumber };
  }

  /** A cancellation reads this once it holds the month (`holdMonthOf`): nobody is paid meanwhile. */
  private async findPaidAgain(
    db: TTx,
    companyId: string,
    original: IReversedEntry,
  ): Promise<IAmendFacts['paidAgain']> {
    if (payMonthOf(original) === null) {
      return null;
    }
    const paid = await this.payments.findOther(db, companyId, original.id);
    // Not whose pay it is: whoever cancels may not see that (QT-59 d).
    return (
      paid && {
        entryNumber: original.entryNumber,
        salaryMonth: paid.salaryMonth,
        ...paid.holder,
      }
    );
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
