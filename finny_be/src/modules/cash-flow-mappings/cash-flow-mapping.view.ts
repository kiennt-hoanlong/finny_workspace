import { ECashFlowDirection, getReportLineTitle, ICashFlowMapping } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { fromDirectionColumn } from './cash-flow-direction';

const CODED_REF = { select: { id: true, code: true, name: true } } as const;

export const CASH_FLOW_MAPPING_SELECT = {
  id: true,
  direction: true,
  contraAccountId: true,
  sampleEntryId: true,
  reportLineId: true,
  isExcluded: true,
  isSeeded: true,
  updatedAt: true,
  contraAccount: CODED_REF,
  sampleEntry: CODED_REF,
  reportLine: CODED_REF,
  updatedBy: { select: { name: true } },
} satisfies Prisma.CashFlowMappingSelect;

export type TCashFlowMappingRow = Prisma.CashFlowMappingGetPayload<{
  select: typeof CASH_FLOW_MAPPING_SELECT;
}>;

export const toCashFlowMappingView = (row: TCashFlowMappingRow): ICashFlowMapping => ({
  id: row.id,
  direction: fromDirectionColumn(row.direction),
  contraAccount: row.contraAccount,
  sampleEntry: row.sampleEntry,
  indicator: row.reportLine && {
    ...row.reportLine,
    name: getReportLineTitle(row.reportLine.name),
  },
  isSeeded: row.isSeeded,
  updatedByName: row.updatedBy?.name ?? null,
  updatedAt: row.updatedAt.toISOString(),
});

/**
 * The values a line of the log keeps of a row, before or after a save. The codes are kept with the
 * ids: they name the row in the exception report and in MSG-CHUNG-10 once it is deleted.
 */
export const composeMappingValues = (row: TCashFlowMappingRow) => ({
  direction: fromDirectionColumn(row.direction),
  contraAccountId: row.contraAccountId,
  contraAccountCode: row.contraAccount.code,
  sampleEntryId: row.sampleEntryId,
  sampleEntryCode: row.sampleEntry?.code ?? null,
  reportLineId: row.reportLineId,
  reportLineCode: row.reportLine?.code ?? null,
  isExcluded: row.isExcluded,
});

const DIRECTION_ORDER: Readonly<Record<ECashFlowDirection, number>> = {
  [ECashFlowDirection.In]: 0,
  [ECashFlowDirection.Out]: 1,
};

/** "Không tính" has no code and comes first, as in Bảng 4.19b. */
const orderKeyOf = ({ indicator, contraAccount, sampleEntry }: ICashFlowMapping): string[] => [
  indicator?.code ?? '',
  contraAccount.code,
  sampleEntry?.code ?? '',
];

/** 4.19 bước 1: by direction, then by line of B03, then by account and sample transaction. */
export const compareMappings = (left: ICashFlowMapping, right: ICashFlowMapping): number => {
  const byDirection = DIRECTION_ORDER[left.direction] - DIRECTION_ORDER[right.direction];
  if (byDirection !== 0) return byDirection;
  const rightKey = orderKeyOf(right);
  return orderKeyOf(left)
    .map((part, index) => part.localeCompare(rightKey[index] ?? ''))
    .reduce((order, next) => order || next, 0);
};
