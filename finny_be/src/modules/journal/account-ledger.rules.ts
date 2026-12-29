import {
  EEntrySide,
  foldSearchText,
  ICodedRef,
  ILedgerLine,
  ILedgerLineEntry,
  ILedgerLineForeign,
  ILedgerLinePartner,
  IMisaEntryStanding,
  ISidedAmount,
} from '@finny/shared';
import { mergeContraAccountTexts } from './general-journal.rules';
import {
  IMaskableLine,
  IPayrollTotal,
  maskPayrollLines,
  TLedgerRow,
} from './journal-payroll.rules';

/** A line of the books on its way to a ledger, before pay is hidden and the balance runs. */
export interface ILedgerSourceLine extends IMaskableLine {
  id: string;
  entry: ILedgerLineEntry;
  postingDate: string;
  description: string;
  partner: ILedgerLinePartner | null;
  employee: ICodedRef | null;
  foreign: ILedgerLineForeign | null;
  misa: IMisaEntryStanding | null;
}

export interface ILedgerRowsAsk {
  /** By posting date, entry number and line number (QT-38). */
  lines: readonly ILedgerSourceLine[];
  canSeePayroll: boolean;
  /** Debit less credit before the first line. `null`: a ledger without balances (UC 4.7, 4a). */
  openingNet: number | null;
  /** The search text as typed. */
  q?: string;
}

export interface ILedgerRows {
  openingBalance: ISidedAmount | null;
  lines: ILedgerLine[];
  lineCount: number;
  totalDebit: number;
  totalCredit: number;
  closingBalance: ISidedAmount | null;
}

/** A balance as its side and its size. At 0 the side says nothing: it is the debit one. */
export const toSidedAmount = (net: number): ISidedAmount =>
  net < 0 ? { side: EEntrySide.Credit, amount: -net } : { side: EEntrySide.Debit, amount: net };

/**
 * `maskPayrollLines` leaves a total for each account and side of an entry. A ledger is of one
 * account, whose children count as itself, and says both sides in one row: the totals of an entry
 * become one, at the place of the first.
 */
const mergePayrollTotals = (
  rows: readonly TLedgerRow<ILedgerSourceLine>[],
): TLedgerRow<ILedgerSourceLine>[] => {
  const totals = new Map<string, IPayrollTotal>();
  const merged: TLedgerRow<ILedgerSourceLine>[] = [];
  rows.forEach((row) => {
    if (!row.isPayrollTotal) {
      merged.push(row);
      return;
    }
    const { entryId, debit, credit, contraAccountText } = row.total;
    const found = totals.get(entryId);
    if (found === undefined) {
      const total = { ...row.total };
      totals.set(entryId, total);
      merged.push({ isPayrollTotal: true, total });
      return;
    }
    found.debit += debit;
    found.credit += credit;
    found.contraAccountText = mergeContraAccountTexts([found.contraAccountText, contraAccountText]);
  });
  return merged;
};

type TUnbalancedLine = Omit<ILedgerLine, 'balance'>;

const toPlainLine = (line: ILedgerSourceLine): TUnbalancedLine => ({
  id: line.id,
  entry: line.entry,
  postingDate: line.postingDate,
  description: line.description,
  contraAccountText: line.contraAccountText,
  debit: line.debit,
  credit: line.credit,
  partner: line.partner,
  employee: line.employee,
  foreign: line.foreign,
  payrollMasked: false,
  misa: line.misa,
});

/**
 * Built field by field: nothing of the lines it stands for slips through (QT-59 d). It has the id of
 * the first of them, as on the page of the entry (`maskEntryLines`), which brings that line out.
 */
const toPayrollLine = (
  total: IPayrollTotal,
  {
    id,
    entry,
    postingDate,
    misa,
  }: Pick<ILedgerSourceLine, 'id' | 'entry' | 'postingDate' | 'misa'>,
): TUnbalancedLine => ({
  id,
  entry,
  postingDate,
  description: null,
  contraAccountText: total.contraAccountText,
  debit: total.debit,
  credit: total.credit,
  partner: null,
  employee: null,
  foreign: null,
  payrollMasked: true,
  misa,
});

const composeSearch = (q: string | undefined): ((line: ILedgerLine) => boolean) => {
  const words = foldSearchText(q ?? '');
  // A row merged for payroll has no description, so it is only found by its numbers.
  return ({ entry, description }) =>
    words === '' ||
    [entry.entryNumber, entry.documentNumber, description].some(
      (text) => text !== null && foldSearchText(text).includes(words),
    );
};

/**
 * The rows of a ledger (UC 4.7 bước 3 to 6): pay hidden from whoever may not see it, the balance
 * after each row, the totals. The search comes last: it hides rows and changes no figure.
 */
export const composeLedgerRows = ({
  lines,
  canSeePayroll,
  openingNet,
  q,
}: ILedgerRowsAsk): ILedgerRows => {
  const lineKey = ({ entryId, lineNo }: Pick<IPayrollTotal, 'entryId' | 'lineNo'>) =>
    `${entryId}:${lineNo}`;
  const sources = new Map(lines.map((line) => [lineKey(line), line]));
  const rows = mergePayrollTotals(maskPayrollLines(lines, { canSeePayroll })).flatMap((row) => {
    if (!row.isPayrollTotal) {
      return [toPlainLine(row.line)];
    }
    const source = sources.get(lineKey(row.total));
    return source === undefined ? [] : [toPayrollLine(row.total, source)];
  });

  let totalDebit = 0;
  let totalCredit = 0;
  const balanceNow = (): ISidedAmount | null =>
    openingNet === null ? null : toSidedAmount(openingNet + totalDebit - totalCredit);
  const openingBalance = balanceNow();
  const balanced = rows.map((row): ILedgerLine => {
    totalDebit += row.debit;
    totalCredit += row.credit;
    return { ...row, balance: balanceNow() };
  });
  return {
    openingBalance,
    lines: balanced.filter(composeSearch(q)),
    lineCount: balanced.length,
    totalDebit,
    totalCredit,
    closingBalance: balanceNow(),
  };
};
