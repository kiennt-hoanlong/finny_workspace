import { ACCOUNTING_CURRENCY } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { fromDateColumn } from '../../database/date-column';
import { ILedgerSourceLine } from './account-ledger.rules';
import { PAYROLL_EXPENSE_ITEM_CODE } from './ledger-catalog.rules';

const FOREIGN_DECIMALS = 2;
const RATE_DECIMALS = 6;

export const CODED_REF_SELECT = { id: true, code: true, name: true } as const;

/** The columns a line of a ledger is built from. */
export const LEDGER_LINE_SELECT = {
  id: true,
  lineNo: true,
  postingDate: true,
  debit: true,
  credit: true,
  description: true,
  contraAccountText: true,
  foreignAmount: true,
  lineExchangeRate: true,
  partnerCodeAtPosting: true,
  account: { select: CODED_REF_SELECT },
  partner: { select: { ...CODED_REF_SELECT, mergedInto: { select: CODED_REF_SELECT } } },
  employee: { select: { id: true, code: true, fullName: true } },
  expenseItem: { select: { code: true } },
  journalEntry: {
    select: {
      id: true,
      origin: true,
      entryNumber: true,
      documentNumber: true,
      description: true,
      currencyCode: true,
      exchangeRate: true,
    },
  },
} satisfies Prisma.JournalEntryLineSelect;

type TLineRow = Prisma.JournalEntryLineGetPayload<{ select: typeof LEDGER_LINE_SELECT }>;

/** `isOriginal`: "Theo mã gốc", the partner of the line itself and not the one kept (QT-37). */
export const toLedgerSourceLine = (row: TLineRow, isOriginal: boolean): ILedgerSourceLine => {
  const { journalEntry: entry, partner, employee } = row;
  const counted = isOriginal ? partner : (partner?.mergedInto ?? partner);
  const foreignAmount = entry.currencyCode === ACCOUNTING_CURRENCY ? null : row.foreignAmount;
  return {
    id: row.id,
    entryId: entry.id,
    entryOrigin: entry.origin,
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
        : {
            id: counted.id,
            code: counted.code,
            name: counted.name,
            postedCode: row.partnerCodeAtPosting ?? partner.code,
          },
    employeeId: employee?.id ?? null,
    employee:
      employee === null ? null : { id: employee.id, code: employee.code, name: employee.fullName },
    foreign:
      foreignAmount === null
        ? null
        : {
            currencyCode: entry.currencyCode,
            amount: foreignAmount.toFixed(FOREIGN_DECIMALS),
            exchangeRate: (row.lineExchangeRate ?? entry.exchangeRate).toFixed(RATE_DECIMALS),
          },
  };
};
