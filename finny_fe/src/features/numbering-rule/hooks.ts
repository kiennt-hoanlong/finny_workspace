import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useQueryStates } from 'nuqs';

import { refreshAfterWrite } from '@/lib';

import {
  changeNumberingRuleFromDate,
  checkNumberingRuleChange,
  deleteNumberingRule,
  setupNumberingRule,
} from './api';
import { numberingRuleKeys, numberingScreenOptions, voucherTypeNumberingOptions } from './queries';
import { numberingPageSearchParams } from './search-params';

import type { ENumberingRowFilter, INumberingRow, INumberingRuleInput } from '@finny/shared';

export const useNumberingPageParams = () => useQueryStates(numberingPageSearchParams);

export const useNumberingScreenQuery = (filter: ENumberingRowFilter) =>
  useQuery(numberingScreenOptions(filter));

/** The suggestion of the type; the journal entry numbers have none (`null`). */
export const useVoucherTypeNumberingQuery = (id: string | null) =>
  useQuery({ ...voucherTypeNumberingOptions(id ?? ''), enabled: id !== null });

/** Reads every filter of the screen again after a write. */
const useRefreshNumbering = () => {
  const queryClient = useQueryClient();
  return async () => refreshAfterWrite(queryClient, [numberingRuleKeys.all]);
};

/** `onDone` once the screen is read again, with the row as the backend left it and the body. */
type TOnDone = (row: INumberingRow, input: INumberingRuleInput) => void;

export const useSetupNumberingMutation = (onDone: TOnDone) => {
  const refresh = useRefreshNumbering();
  return useMutation({
    mutationFn: setupNumberingRule,
    onSuccess: async (row, input) => {
      await refresh();
      onDone(row, input);
    },
  });
};

export const useChangeNumberingFromDateMutation = (onDone: TOnDone) => {
  const refresh = useRefreshNumbering();
  return useMutation({
    mutationFn: changeNumberingRuleFromDate,
    onSuccess: async (row, input) => {
      await refresh();
      onDone(row, input);
    },
  });
};

/** The checks of Đổi từ ngày before its question: nothing is saved, nothing to read again. */
export const useCheckNumberingChangeMutation = () =>
  useMutation({ mutationFn: checkNumberingRuleChange });

export const useDeleteNumberingMutation = (onDone: (row: INumberingRow) => void) => {
  const refresh = useRefreshNumbering();
  return useMutation({
    mutationFn: deleteNumberingRule,
    onSuccess: async (row) => {
      await refresh();
      onDone(row);
    },
  });
};
