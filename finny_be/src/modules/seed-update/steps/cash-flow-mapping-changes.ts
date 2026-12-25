import { CashFlowDirection, Prisma } from '@prisma/client';
import { toSeedWord } from '../../accounts/account-seed.rules';
import {
  DIRECTION_WORDS,
  ISeedCashFlowMapping,
  toSeedCashFlowMappings,
} from '../../cash-flow-mappings/cash-flow-mapping-seed.rules';
import {
  CASH_FLOW_MAPPING_SELECT,
  TCashFlowMappingRow,
} from '../../cash-flow-mappings/cash-flow-mapping.view';
import { readNewSeedRows, readOldSeedRows } from '../seed-files';

/** What names a row of the mapping (QT-90 c). */
type TMappingKey = Pick<ISeedCashFlowMapping, 'direction' | 'accountCode' | 'entryCode'>;

/** A row of the mapping, with who edited it last: nobody, for one still as Finny loaded it. */
export type TMappingRow = TCashFlowMappingRow & { updatedById: string | null };

const isSameKey = (a: TMappingKey, b: TMappingKey): boolean =>
  a.direction === b.direction && a.accountCode === b.accountCode && a.entryCode === b.entryCode;

const without = (
  rows: readonly ISeedCashFlowMapping[],
  others: readonly ISeedCashFlowMapping[],
): ISeedCashFlowMapping[] => rows.filter((row) => !others.some((other) => isSameKey(row, other)));

export const findAddedMappings = (
  before: readonly ISeedCashFlowMapping[],
  after: readonly ISeedCashFlowMapping[],
): ISeedCashFlowMapping[] => without(after, before);

export const findRemovedMappings = (
  before: readonly ISeedCashFlowMapping[],
  after: readonly ISeedCashFlowMapping[],
): ISeedCashFlowMapping[] => without(before, after);

/** The row there is under the key: at most one, as the unique index counts an empty entry too. */
export const findMappingRow = (
  rows: readonly TMappingRow[],
  key: TMappingKey,
): TMappingRow | undefined =>
  rows.find((row) =>
    isSameKey(key, {
      direction: row.direction,
      accountCode: row.contraAccount.code,
      entryCode: row.sampleEntry?.code ?? null,
    }),
  );

/** "dòng nối Tiền vào, 515, NV052". */
export const nameMappingKey = ({ direction, accountCode, entryCode }: TMappingKey): string => {
  const word = toSeedWord<CashFlowDirection>(DIRECTION_WORDS, direction);
  return `dòng nối ${[word, accountCode, ...(entryCode === null ? [] : [entryCode])].join(', ')}`;
};

/** "chỉ tiêu 06", or "Không tính". */
export const nameMappingLine = (lineCode: string | null | undefined): string =>
  lineCode ? `chỉ tiêu ${lineCode}` : 'Không tính';

const FILE = 'nap-san-anh-xa-luu-chuyen-tien.csv';

/** The two versions of the file: the second is copied from Bảng 4.19b of the spec. */
export const readMappingFiles = () => ({
  before: toSeedCashFlowMappings(readOldSeedRows(FILE)),
  after: toSeedCashFlowMappings(readNewSeedRows(FILE)),
});

export const readMappingRows = (tx: Prisma.TransactionClient): Promise<TMappingRow[]> =>
  tx.cashFlowMapping.findMany({ select: { ...CASH_FLOW_MAPPING_SELECT, updatedById: true } });
