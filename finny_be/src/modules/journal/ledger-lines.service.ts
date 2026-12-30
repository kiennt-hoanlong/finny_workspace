import {
  EBooksVersion,
  EJournalEntryOrigin,
  IAccountLedgerFilter,
  ILedgerDayRange,
  LEDGER_LINES_MAX,
  ON_BOOK_ENTRY_STATUSES,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { toDateColumn } from '../../database/date-column';
import { LEDGER_LINE_SELECT, TLedgerLineRow } from './account-ledger.view';
import { PAYABLE_TO_EMPLOYEES } from './journal-payroll.rules';
import { ledgerErrors } from './ledger-books.errors';
import { PAYROLL_EXPENSE_ITEM_CODE } from './ledger-catalog.rules';
import {
  inBookOrder,
  MISA_EDITED_LINE_SELECT,
  MISA_FOLLOWED_LINE_SELECT,
  toEditedLineRow,
  toFollowedLineRow,
} from './misa-ledger-line.view';

type TTx = Prisma.TransactionClient;
type TLineWhere = Prisma.JournalEntryLineWhereInput;
type TMisaLineWhere = Prisma.MisaVersionLineWhereInput;

/** Which lines a ledger is of, whatever its days. */
export interface ILedgerLinesAsk {
  companyId: string;
  accountIds: string[];
  /** The original books when left out. */
  version?: EBooksVersion;
  filter: IAccountLedgerFilter;
  /** The partner of `filter`, with those merged into it (QT-37). */
  partnerIds?: string[];
  canSeePayroll: boolean;
}

/** What the filters look at: columns the lines of both versions have. */
interface ILineColumns {
  expenseItemId?: string;
  fundSourceId?: string;
  partnerId?: { in: string[] };
  employeeId?: string;
  departmentId?: string;
  projectId?: string;
}

const IN_THE_BOOKS = {
  status: { in: [...ON_BOOK_ENTRY_STATUSES] },
} satisfies Prisma.JournalEntryWhereInput;

/** The entries the MISA version has as their original does. */
const FOLLOWED_IN_MISA = {
  ...IN_THE_BOOKS,
  NOT: { misaVersion: { isEdited: true } },
} satisfies Prisma.JournalEntryWhereInput;

/** `payOriginOf` as a condition. */
const PAYROLL_IMPORT = {
  OR: [{ origin: EJournalEntryOrigin.PayrollImport }, { payrollSourceMonth: { not: null } }],
} satisfies Prisma.JournalEntryWhereInput;

const PAY_ACCOUNT = { account: { code: { startsWith: PAYABLE_TO_EMPLOYEES } } };
const PAY_ITEM = { expenseItem: { code: PAYROLL_EXPENSE_ITEM_CODE } };

/** `isPayrollLine` as a condition (QT-59 d), on the lines of each version. */
export const PAYROLL_LINES: TLineWhere = {
  OR: [{ journalEntry: PAYROLL_IMPORT }, PAY_ACCOUNT, PAY_ITEM],
};
const MISA_PAYROLL_LINES: TMisaLineWhere = {
  OR: [{ misaEntry: { journalEntry: PAYROLL_IMPORT } }, PAY_ACCOUNT, PAY_ITEM],
};

/**
 * The filters as conditions. Employee, department and project do not narrow the pay lines a reader
 * may not see: person by person, or one team of one person after the other, the totals left would
 * tell what each is paid (QT-59 d).
 */
const composeFilters = <TPayroll>(
  { filter, partnerIds, canSeePayroll }: ILedgerLinesAsk,
  payrollLines: TPayroll,
): (ILineColumns | { OR: (ILineColumns | TPayroll)[] })[] => {
  const { employeeId, departmentId, projectId, expenseItemId, fundSourceId } = filter;
  const always = { expenseItemId, fundSourceId, partnerId: partnerIds && { in: partnerIds } };
  if ([employeeId, departmentId, projectId].every((id) => id === undefined)) {
    return [always];
  }
  const narrowed = { employeeId, departmentId, projectId };
  return [always, canSeePayroll ? narrowed : { OR: [narrowed, payrollLines] }];
};

/** The lines in the books, those of the original whatever the version. */
const linesInBooks = (ask: ILedgerLinesAsk): TLineWhere => ({
  companyId: ask.companyId,
  accountId: { in: ask.accountIds },
  journalEntry: IN_THE_BOOKS,
  AND: composeFilters(ask, PAYROLL_LINES),
});

/** The lines entries were given in the MISA version, posted there on these days. */
const linesEdited = (ask: ILedgerLinesAsk, postingDate: Prisma.DateTimeFilter): TMisaLineWhere => ({
  companyId: ask.companyId,
  accountId: { in: ask.accountIds },
  misaEntry: { isEdited: true, postingDate },
  AND: composeFilters(ask, MISA_PAYROLL_LINES),
});

/** Whether the ledger is of all that its account holds. */
const isWholeAccount = ({ partnerId, employeeId, fundSourceId }: IAccountLedgerFilter): boolean =>
  partnerId === undefined && employeeId === undefined && fundSourceId === undefined;

const SIDES = { debit: true, credit: true } as const;

const netOf = (
  sum: { debit: Prisma.Decimal | null; credit: Prisma.Decimal | null } | undefined,
): number => (sum?.debit?.toNumber() ?? 0) - (sum?.credit?.toNumber() ?? 0);

/**
 * The lines a ledger is made of, in either version of the books. In the MISA version an entry
 * edited there has the lines it was given there; every other one has those of its original
 * (`toMisaDetailRow`). Runs in the snapshot of the caller.
 */
@Injectable()
export class LedgerLinesService {
  /** The lines of the days, in the order of the books; more than a ledger shows are refused. */
  async read(tx: TTx, ask: ILedgerLinesAsk, days: ILedgerDayRange): Promise<TLedgerLineRow[]> {
    const postingDate = { gte: toDateColumn(days.from), lte: toDateColumn(days.to) };
    const rows =
      ask.version === EBooksVersion.Misa
        ? await this.readMisa(tx, ask, postingDate)
        : await this.readOriginal(tx, ask, postingDate);
    if (rows.length > LEDGER_LINES_MAX) {
      throw ledgerErrors.rangeTooWide();
    }
    return rows;
  }

  /**
   * Whether pay lines are among those of these days; without `from`, of every day until then. For a
   * reader who may not see them: no filter by person narrows them (`composeFilters`), so the answer
   * is the same whoever is asked for, and does not tell whose they are.
   */
  async holdsPay(
    tx: TTx,
    ask: ILedgerLinesAsk,
    { from, to }: { from?: string; to: string },
  ): Promise<boolean> {
    const postingDate = {
      lte: toDateColumn(to),
      ...(from === undefined ? {} : { gte: toDateColumn(from) }),
    };
    const original = await tx.journalEntryLine.findFirst({
      where: {
        ...linesInBooks(ask),
        ...(ask.version === EBooksVersion.Misa ? { journalEntry: FOLLOWED_IN_MISA } : {}),
        AND: [...composeFilters(ask, PAYROLL_LINES), PAYROLL_LINES],
        postingDate,
      },
      select: { id: true },
    });
    if (original !== null || ask.version !== EBooksVersion.Misa) {
      return original !== null;
    }
    const edited = await tx.misaVersionLine.findFirst({
      where: {
        ...linesEdited(ask, postingDate),
        AND: [...composeFilters(ask, MISA_PAYROLL_LINES), MISA_PAYROLL_LINES],
      },
      select: { id: true },
    });
    return edited !== null;
  }

  /** Debit less credit of every line before `from` (QT-33: no opening balance is stored). */
  async readOpeningNet(tx: TTx, ask: ILedgerLinesAsk, from: string): Promise<number> {
    const before = toDateColumn(from);
    const original = await this.readOriginalNet(tx, ask, before);
    return ask.version === EBooksVersion.Misa
      ? original + (await this.readEditedNet(tx, ask, before))
      : original;
  }

  private async readOriginal(
    tx: TTx,
    ask: ILedgerLinesAsk,
    postingDate: Prisma.DateTimeFilter,
  ): Promise<TLedgerLineRow[]> {
    const rows = await tx.journalEntryLine.findMany({
      where: { ...linesInBooks(ask), postingDate },
      orderBy: [
        { postingDate: 'asc' },
        { journalEntry: { entryNumberSeq: 'asc' } },
        { lineNo: 'asc' },
      ],
      take: LEDGER_LINES_MAX + 1,
      select: LEDGER_LINE_SELECT,
    });
    return rows.map((row) => ({ ...row, misa: null }));
  }

  private async readMisa(
    tx: TTx,
    ask: ILedgerLinesAsk,
    postingDate: Prisma.DateTimeFilter,
  ): Promise<TLedgerLineRow[]> {
    const followed = await tx.journalEntryLine.findMany({
      where: {
        ...linesInBooks(ask),
        journalEntry: FOLLOWED_IN_MISA,
        postingDate,
      },
      take: LEDGER_LINES_MAX + 1,
      select: MISA_FOLLOWED_LINE_SELECT,
    });
    const edited = await tx.misaVersionLine.findMany({
      where: linesEdited(ask, postingDate),
      take: LEDGER_LINES_MAX + 1,
      select: MISA_EDITED_LINE_SELECT,
    });
    return [...followed.map(toFollowedLineRow), ...edited.map(toEditedLineRow)].sort(inBookOrder);
  }

  /**
   * Of the whole account, the periods that ended before are read from the balances kept for them,
   * and only the days since then from the lines; under a filter, everything is read from the lines.
   */
  private async readOriginalNet(tx: TTx, ask: ILedgerLinesAsk, from: Date): Promise<number> {
    const { companyId, accountIds } = ask;
    const lastWhole = isWholeAccount(ask.filter)
      ? await tx.accountingPeriod.findFirst({
          where: { companyId, endDate: { lt: from } },
          orderBy: { endDate: 'desc' },
          select: { endDate: true },
        })
      : null;
    const kept =
      lastWhole === null
        ? null
        : await tx.accountBalance.aggregate({
            where: {
              companyId,
              accountId: { in: accountIds },
              period: { endDate: { lte: lastWhole.endDate } },
            },
            _sum: SIDES,
          });
    const lines = await tx.journalEntryLine.aggregate({
      where: {
        ...linesInBooks(ask),
        postingDate: { lt: from, ...(lastWhole === null ? {} : { gt: lastWhole.endDate }) },
      },
      _sum: SIDES,
    });
    return netOf(kept?._sum) + netOf(lines._sum);
  }

  /** What the entries edited in the MISA version add there, less what their originals hold. */
  private async readEditedNet(tx: TTx, ask: ILedgerLinesAsk, from: Date): Promise<number> {
    const given = await tx.misaVersionLine.aggregate({
      where: linesEdited(ask, { lt: from }),
      _sum: SIDES,
    });
    const replaced = await tx.journalEntryLine.aggregate({
      where: {
        ...linesInBooks(ask),
        journalEntry: { ...IN_THE_BOOKS, misaVersion: { isEdited: true } },
        postingDate: { lt: from },
      },
      _sum: SIDES,
    });
    return netOf(given._sum) - netOf(replaced._sum);
  }
}
