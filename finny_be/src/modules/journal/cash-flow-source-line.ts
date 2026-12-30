import { Prisma } from '@prisma/client';
import { ICashFlowSourceLine } from './journal-cash-flow.rules';
import { movesDongAlone } from './journal-exchange-difference.rules';

/** The columns of a saved line its cash lines are made of. */
export const CASH_FLOW_SOURCE_LINE_SELECT = {
  id: true,
  lineNo: true,
  pairNo: true,
  accountId: true,
  account: { select: { code: true, tracksForeignCurrency: true, requiresCashSource: true } },
  debit: true,
  credit: true,
  foreignAmount: true,
  partnerId: true,
} satisfies Prisma.JournalEntryLineSelect;

export type TSavedSourceLine = Prisma.JournalEntryLineGetPayload<{
  select: typeof CASH_FLOW_SOURCE_LINE_SELECT;
}>;

export const toCashFlowSourceLine = (line: TSavedSourceLine): ICashFlowSourceLine => ({
  lineNo: line.lineNo,
  pairNo: line.pairNo,
  accountId: line.accountId,
  accountCode: line.account.code,
  debit: line.debit.toNumber(),
  credit: line.credit.toNumber(),
  partnerId: line.partnerId,
  isDongAlone: movesDongAlone(line),
});
