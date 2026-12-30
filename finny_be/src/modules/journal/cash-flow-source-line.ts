import { Prisma } from '@prisma/client';
import { ICashFlowSourceLine } from './journal-cash-flow.rules';
import { movesDongAlone } from './journal-exchange-difference.rules';
import { IFileRow, withFilePairs } from './journal-file-pairs.rules';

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
  entryImportId: true,
  entryImportRow: true,
} satisfies Prisma.JournalEntryLineSelect;

export type TSavedSourceLine = Prisma.JournalEntryLineGetPayload<{
  select: typeof CASH_FLOW_SOURCE_LINE_SELECT;
}>;

const toSourceLine = (line: TSavedSourceLine): ICashFlowSourceLine & IFileRow => ({
  lineNo: line.lineNo,
  pairNo: line.pairNo,
  accountId: line.accountId,
  accountCode: line.account.code,
  debit: line.debit.toNumber(),
  credit: line.credit.toNumber(),
  partnerId: line.partnerId,
  isDongAlone: movesDongAlone(line),
  entryImportId: line.entryImportId,
  entryImportRow: line.entryImportRow,
});

/** The lines of one entry: those made from a row of a file answer each other. */
export const toCashFlowSourceLines = (lines: readonly TSavedSourceLine[]): ICashFlowSourceLine[] =>
  withFilePairs(lines.map(toSourceLine));
