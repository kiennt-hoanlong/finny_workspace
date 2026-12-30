import { Prisma } from '@prisma/client';
import {
  isInternalPartner,
  readCashFlowSources,
  sumAmounts,
  TCashFlowSource,
} from './cash-flow-line.rules';
import { IMirroredGroup } from './cash-flow-mirror.rules';

type TTx = Prisma.TransactionClient;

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
  contraPartner: { select: { internalCompanyId: true } },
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
  /** `cashFlowGroupKey`. */
  key: string;
  journalEntryId: string;
  journalLineId: string;
  lineNo: number;
  groupNo: number;
  /** What its money was cut from, the same for every part. */
  sources: readonly TCashFlowSource[];
  parts: TCashFlowGroupLine[];
}

const composeOrigin = (sources: readonly TCashFlowSource[]): string =>
  sources
    .map(({ cashLineNo, contraLineNo }) => [cashLineNo ?? '', contraLineNo].join(' '))
    .join(', ');

/** The groups of the lines, read in the order of the lines, the groups, the parts. */
export const toCashFlowGroups = (lines: readonly TCashFlowGroupLine[]): ICashFlowLineGroup[] => {
  const byKey = new Map<string, TCashFlowGroupLine[]>();
  lines.forEach((line) => {
    const key = cashFlowGroupKey(line.journalLineId, line.groupNo);
    byKey.set(key, [...(byKey.get(key) ?? []), line]);
  });
  return [...byKey].flatMap(([key, parts]) =>
    parts.slice(0, 1).map((first) => {
      const sources = readCashFlowSources(first.sources);
      return {
        key,
        journalEntryId: first.journalEntryId,
        journalLineId: first.journalLineId,
        lineNo: first.journalLine.lineNo,
        place: first.journalLine.pairNo ?? first.journalLine.lineNo,
        groupNo: first.groupNo,
        cashAccountId: first.journalLine.accountId,
        contraAccountIds: first.contraAccountIds,
        contraPartnerId: first.contraPartnerId,
        isInternal: isInternalPartner(first.contraPartner),
        direction: first.direction,
        amount: sumAmounts(parts.map(({ amount }) => ({ amount: amount.toNumber() }))),
        report: parts
          .map(({ amount, classification, indicatorId }) =>
            [amount.toFixed(), classification, indicatorId ?? ''].join(' '),
          )
          .join(', '),
        origin: sources[0]?.origin ?? composeOrigin(sources),
        sources,
        parts,
      };
    }),
  );
};

/** The groups of the cash lines asked for, in the order of the lines and of the groups. */
export const readCashFlowGroups = async (
  db: TTx,
  where: Prisma.CashFlowLineWhereInput,
): Promise<ICashFlowLineGroup[]> => {
  const lines = await db.cashFlowLine.findMany({
    where,
    orderBy: [{ journalLine: { lineNo: 'asc' } }, { groupNo: 'asc' }, { partNo: 'asc' }],
    select: CASH_FLOW_GROUP_LINE_SELECT,
  });
  return toCashFlowGroups(lines);
};

/** What a cash line reports, and who said so, when and why (QT-79 d). */
export type TCashFlowReported = Pick<
  TCashFlowGroupLine,
  'classification' | 'indicatorId' | 'source' | 'editedById' | 'editedAt' | 'editReason'
>;

export const reportedBy = (part: TCashFlowReported): TCashFlowReported => ({
  classification: part.classification,
  indicatorId: part.indicatorId,
  source: part.source,
  editedById: part.editedById,
  editedAt: part.editedAt,
  editReason: part.editReason,
});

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
