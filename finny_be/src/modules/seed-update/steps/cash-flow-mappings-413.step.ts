import { EAuditAction } from '@finny/shared';
import { ISeedCashFlowMapping } from '../../cash-flow-mappings/cash-flow-mapping-seed.rules';
import { composeMappingEntry } from '../../cash-flow-mappings/cash-flow-mapping.errors';
import { composeMappingValues } from '../../cash-flow-mappings/cash-flow-mapping.view';
import { mergePlans } from '../seed-row-plan';
import { EMPTY_PLAN, ISeedUpdatePlan, ISeedUpdateStep } from '../seed-update-step';
import {
  findMappingRow,
  findRemovedMappings,
  TMappingRow,
  nameMappingKey,
  nameMappingLine,
  readMappingFiles,
  readMappingRows,
} from './cash-flow-mapping-changes';

const planRemoved = (rows: readonly TMappingRow[], seed: ISeedCashFlowMapping): ISeedUpdatePlan => {
  const text = nameMappingKey(seed);
  const row = findMappingRow(rows, seed);
  if (!row) return { ...EMPTY_PLAN, upToDate: [`không còn ${text}`] };
  const current = nameMappingLine(row.reportLine?.code);
  if (!row.isSeeded) {
    return { ...EMPTY_PLAN, kept: [`người dùng đã tự thêm ${text}, đang vào ${current}`] };
  }
  const isEdited = row.updatedById !== null || (row.reportLine?.code ?? null) !== seed.lineCode;
  const edited = isEdited
    ? '. Dòng này đã có người sửa, vẫn xóa theo quyết định của chủ dự án'
    : '';
  return {
    ...EMPTY_PLAN,
    changes: [
      {
        text: `xóa ${text}: ${current}${edited}`,
        write: async (tx) => {
          await tx.cashFlowMapping.delete({ where: { id: row.id } });
        },
        entry: composeMappingEntry(EAuditAction.Delete, row.id, composeMappingValues(row), null),
      },
    ],
  };
};

export const planMappingRemovals = (
  rows: readonly TMappingRow[],
  removed: readonly ISeedCashFlowMapping[],
): ISeedUpdatePlan => mergePlans(removed.map((seed) => planRemoved(rows, seed)));

/**
 * FIN-02 QT-90 b: no row of Finny goes to 61 any more. NOT among the steps the command runs: until
 * TASK-1306, the revaluation of FIN-13 still posts against 4131, whose cash lines these two send to
 * 61. It joins `SEED_UPDATE_STEPS` once that is done.
 */
export const cashFlowMappings413Step: ISeedUpdateStep = {
  name: 'cash-flow-mappings-413',
  title: 'Xóa hai dòng nối nạp sẵn của tài khoản 413 vào chỉ tiêu 61',
  plan: async (tx) => {
    const { before, after } = readMappingFiles();
    return planMappingRemovals(await readMappingRows(tx), findRemovedMappings(before, after));
  },
};
