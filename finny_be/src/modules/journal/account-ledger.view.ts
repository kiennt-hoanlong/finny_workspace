import { ACCOUNTING_CURRENCY, ICodedRef, IMisaEntryStanding } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { fromDateColumn } from '../../database/date-column';
import { ILedgerSourceLine } from './account-ledger.rules';
import { PAY_ORIGIN_SELECT, payOriginOf } from './journal-payroll.rules';
import { PAYROLL_EXPENSE_ITEM_CODE } from './ledger-catalog.rules';

const FOREIGN_DECIMALS = 2;
const RATE_DECIMALS = 6;

export const CODED_REF_SELECT = { id: true, code: true, name: true } as const;

/** What the lines of both versions have: `misa_version_lines` keeps these columns too. */
export const LEDGER_LINE_COLUMNS = {
  id: true,
  lineNo: true,
  debit: true,
  credit: true,
  description: true,
  contraAccountText: true,
  foreignAmount: true,
  lineExchangeRate: true,
  partnerCodeAtPosting: true,
  account: { select: CODED_REF_SELECT },
  partner: { select: CODED_REF_SELECT },
  employee: { select: { id: true, code: true, fullName: true } },
  employeeNameLogSeq: true,
  expenseItem: { select: { code: true } },
} satisfies Prisma.JournalEntryLineSelect & Prisma.MisaVersionLineSelect;

/** The columns a line of a ledger is built from. */
export const LEDGER_LINE_SELECT = {
  ...LEDGER_LINE_COLUMNS,
  postingDate: true,
  journalEntry: {
    select: {
      id: true,
      ...PAY_ORIGIN_SELECT,
      entryNumber: true,
      documentNumber: true,
      description: true,
      currencyCode: true,
    },
  },
} satisfies Prisma.JournalEntryLineSelect;

/** A line of the version of the books a ledger is read from. */
export type TLedgerLineRow = Prisma.JournalEntryLineGetPayload<{
  select: typeof LEDGER_LINE_SELECT;
}> & {
  /** How its entry stands in the MISA version; `null` in the original books. */
  misa: IMisaEntryStanding | null;
};

/** `countedOf`: the partner the ledger shows the postings of a partner under (QT-37). */
export const toLedgerSourceLine = (
  row: TLedgerLineRow,
  countedOf: (partnerId: string) => ICodedRef | null,
): ILedgerSourceLine => {
  const { journalEntry: entry, partner, employee } = row;
  const counted = partner && countedOf(partner.id);
  const foreignAmount = entry.currencyCode === ACCOUNTING_CURRENCY ? null : row.foreignAmount;
  return {
    id: row.id,
    entryId: entry.id,
    entryOrigin: payOriginOf(entry),
    lineNo: row.lineNo,
    account: row.account,
    isPayrollItem: row.expenseItem?.code === PAYROLL_EXPENSE_ITEM_CODE,
    entry: {
      id: entry.id,
      // Every entry in the books has its number (QT-05).
      entryNumber: entry.entryNumber ?? '',
      documentNumber: entry.documentNumber,
    },
    postingDate: fromDateColumn(row.postingDate),
    description: row.description ?? entry.description,
    contraAccountText: row.contraAccountText,
    debit: row.debit.toNumber(),
    credit: row.credit.toNumber(),
    partner:
      partner === null || counted === null
        ? null
        : { ...counted, postedCode: row.partnerCodeAtPosting ?? partner.code },
    employeeId: employee?.id ?? null,
    employee:
      employee === null ? null : { id: employee.id, code: employee.code, name: employee.fullName },
    foreign:
      foreignAmount === null
        ? null
        : {
            currencyCode: entry.currencyCode,
            amount: foreignAmount.toFixed(FOREIGN_DECIMALS),
            exchangeRate: row.lineExchangeRate?.toFixed(RATE_DECIMALS) ?? null,
          },
    misa: row.misa,
  };
};
