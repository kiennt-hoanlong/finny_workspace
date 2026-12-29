import { Prisma } from '@prisma/client';
import { readCashFlowSources, sumAmounts } from './cash-flow-line.rules';
import { IMirroredGroup } from './cash-flow-mirror.rules';

/** One group of one line: the line by its id, which an amendment keeps. */
export const cashFlowGroupKey = (journalLineId: string, groupNo: number): string =>
  `${journalLineId}:${groupNo}`;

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
  journalLine: {
    select: { lineNo: true, pairNo: true, accountId: true, account: { select: { code: true } } },
  },
} satisfies Prisma.CashFlowLineSelect;

export type TCashFlowGroupLine = Prisma.CashFlowLineGetPayload<{
  select: typeof CASH_FLOW_GROUP_LINE_SELECT;
}>;

/** A group with its parts, by number. */
export interface ICashFlowLineGroup extends IMirroredGroup {
  journalEntryId: string;
  lineNo: number;
  groupNo: number;
  parts: TCashFlowGroupLine[];
}

/** The groups of the lines, read in the order of the lines, the groups, the parts. */
export const toCashFlowGroups = (lines: readonly TCashFlowGroupLine[]): ICashFlowLineGroup[] => {
  const byKey = new Map<string, TCashFlowGroupLine[]>();
  lines.forEach((line) => {
    const key = cashFlowGroupKey(line.journalLineId, line.groupNo);
    byKey.set(key, [...(byKey.get(key) ?? []), line]);
  });
  return [...byKey].flatMap(([key, parts]) =>
    parts.slice(0, 1).map((first) => ({
      key,
      journalEntryId: first.journalEntryId,
      journalLineId: first.journalLineId,
      lineNo: first.journalLine.lineNo,
      place: first.journalLine.pairNo ?? first.journalLine.lineNo,
      groupNo: first.groupNo,
      cashAccountId: first.journalLine.accountId,
      contraAccountIds: first.contraAccountIds,
      contraPartnerId: first.contraPartnerId,
      direction: first.direction,
      amount: sumAmounts(parts.map(({ amount }) => ({ amount: amount.toNumber() }))),
      report: parts
        .map(({ amount, classification, indicatorId }) =>
          [amount.toFixed(), classification, indicatorId ?? ''].join(' '),
        )
        .join(', '),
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
