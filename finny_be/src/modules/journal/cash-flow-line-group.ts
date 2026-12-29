import { Prisma } from '@prisma/client';
import { ICashFlowMoney, readCashFlowSources, sumAmounts } from './cash-flow-line.rules';

/** A cash line with all that a write reads of it, under the lock of its entry. */
export const CASH_FLOW_GROUP_LINE_SELECT = {
  id: true,
  version: true,
  companyId: true,
  journalEntryId: true,
  journalLineId: true,
  groupNo: true,
  partNo: true,
  direction: true,
  amount: true,
  contraAccountIds: true,
  contraAccountText: true,
  contraPartnerId: true,
  classification: true,
  indicatorId: true,
  indicator: { select: { code: true } },
  source: true,
  autoClassification: true,
  autoIndicatorId: true,
  sources: true,
  editedById: true,
  editedAt: true,
  editReason: true,
  journalLine: { select: { lineNo: true, accountId: true, account: { select: { code: true } } } },
} satisfies Prisma.CashFlowLineSelect;

export type TCashFlowGroupLine = Prisma.CashFlowLineGetPayload<{
  select: typeof CASH_FLOW_GROUP_LINE_SELECT;
}>;

/** A group with its place and its parts, by number. */
export interface ICashFlowLineGroup extends ICashFlowMoney {
  journalEntryId: string;
  journalLineId: string;
  lineNo: number;
  groupNo: number;
  parts: TCashFlowGroupLine[];
}

/** The groups of the lines, read in the order of the lines, the groups, the parts. */
export const toCashFlowGroups = (lines: readonly TCashFlowGroupLine[]): ICashFlowLineGroup[] => {
  const byPlace = new Map<string, TCashFlowGroupLine[]>();
  lines.forEach((line) => {
    const place = `${line.journalLineId}:${line.groupNo}`;
    byPlace.set(place, [...(byPlace.get(place) ?? []), line]);
  });
  return [...byPlace.values()].flatMap((parts) =>
    parts.slice(0, 1).map((first) => ({
      journalEntryId: first.journalEntryId,
      journalLineId: first.journalLineId,
      lineNo: first.journalLine.lineNo,
      groupNo: first.groupNo,
      cashAccountId: first.journalLine.accountId,
      contraAccountIds: first.contraAccountIds,
      contraPartnerId: first.contraPartnerId,
      direction: first.direction,
      amount: sumAmounts(parts.map(({ amount }) => ({ amount: amount.toNumber() }))),
      parts,
    })),
  );
};

/** What every part of a group shares: its line, the contra side, what the system chose. */
export const copyOfGroup = (line: TCashFlowGroupLine): Prisma.CashFlowLineUncheckedCreateInput => ({
  companyId: line.companyId,
  journalEntryId: line.journalEntryId,
  journalLineId: line.journalLineId,
  groupNo: line.groupNo,
  direction: line.direction,
  amount: line.amount,
  contraAccountIds: line.contraAccountIds,
  contraAccountText: line.contraAccountText,
  contraPartnerId: line.contraPartnerId,
  classification: line.classification,
  indicatorId: line.indicatorId,
  source: line.source,
  autoClassification: line.autoClassification,
  autoIndicatorId: line.autoIndicatorId,
  sources: readCashFlowSources(line.sources),
});
