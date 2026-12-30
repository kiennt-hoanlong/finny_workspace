import { apiClient } from '@/lib';

import {
  bulkAssignCashFlowResultSchema,
  cashFlowLineDetailSchema,
  cashFlowLinePageSchema,
  cashFlowLineViewSchema,
  cashFlowSplitSchema,
} from './schemas';

import type {
  IBulkAssignCashFlowResult,
  ICashFlowLineDetail,
  ICashFlowLineListQuery,
  ICashFlowLineView,
} from '@finny/shared';

import type {
  ICashFlowLinePage,
  ISplitCashFlowLineVariables,
  IUpdateCashFlowLineVariables,
  TBulkAssignCashFlowVariables,
} from './types';

const CASH_FLOW_LINES_PATH = '/cash-flow-lines';

const linePath = (id: string): string => `${CASH_FLOW_LINES_PATH}/${encodeURIComponent(id)}`;

/**
 * The key of the period is sent once for each. A filter left out is not sent; "Chỉ dòng tiền nội
 * bộ" is sent only when ticked.
 */
const toQueryString = ({ periodId, ...filters }: ICashFlowLineListQuery): string => {
  const params = new URLSearchParams(periodId.map((id) => ['periodId', id]));
  Object.entries(filters).forEach(
    ([key, value]: [string, string | number | boolean | undefined]) => {
      if (value !== undefined && value !== '' && value !== false) params.set(key, String(value));
    },
  );
  return `?${params.toString()}`;
};

/** Route 6.1, "Dòng tiền" of one period or more: 50 rows a page. */
export const getCashFlowLines = async (
  query: ICashFlowLineListQuery,
  signal?: AbortSignal,
): Promise<ICashFlowLinePage> =>
  apiClient(`${CASH_FLOW_LINES_PATH}${toQueryString(query)}`, cashFlowLinePageSchema, { signal });

/** Route 6.5: read each time the box "Sửa chỉ tiêu" opens, so that it never edits an old line. */
export const getCashFlowLine = async (
  id: string,
  signal?: AbortSignal,
): Promise<ICashFlowLineDetail> => apiClient(linePath(id), cashFlowLineDetailSchema, { signal });

/** Route 6.2: an indicator, or "Không tính", for one line. */
export const updateCashFlowLine = async ({
  id,
  input,
}: IUpdateCashFlowLineVariables): Promise<ICashFlowLineView> =>
  apiClient(linePath(id), cashFlowLineViewSchema, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });

/** Route 6.3: the parts replace the whole group the line is in. */
export const splitCashFlowLine = async ({
  id,
  input,
}: ISplitCashFlowLineVariables): Promise<ICashFlowLineView[]> =>
  apiClient(`${linePath(id)}/split`, cashFlowSplitSchema, {
    method: 'POST',
    body: JSON.stringify(input),
  });

/**
 * Route 6.4: one indicator for every row ticked. A row that cannot change is told in `skipped`, and
 * the others still change (UC 4.14, 5a).
 */
export const bulkAssignCashFlow = async (
  input: TBulkAssignCashFlowVariables,
): Promise<IBulkAssignCashFlowResult> =>
  apiClient(`${CASH_FLOW_LINES_PATH}/bulk-assign`, bulkAssignCashFlowResultSchema, {
    method: 'POST',
    body: JSON.stringify(input),
  });
