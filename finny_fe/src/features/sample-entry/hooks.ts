import { ECatalogStatus, EExpenseItemStatus, EVoucherTypeStatusFilter } from '@finny/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useQueryStates } from 'nuqs';

import { accountListOptions } from '@/features/account';
import { useExpenseItemListQuery } from '@/features/expense-item';
import { journalEntryKeys } from '@/features/journal';
import { voucherTypeListOptions } from '@/features/voucher-type';

import {
  createSampleEntry,
  deactivateSampleEntry,
  deleteSampleEntry,
  reactivateSampleEntry,
  updateSampleEntry,
} from './api';
import { SELECTED_SAMPLE_ENTRY_PARAM } from './config';
import { sampleEntryKeys, sampleEntryListOptions, sampleEntryNextCodeOptions } from './queries';
import { composeChoices, getLineAccountRefs } from './sample-entry-view';
import { sampleEntryPageSearchParams, toSampleEntryQuery } from './search-params';

import type { ISampleEntry, ISampleEntryRef } from '@finny/shared';

export const useSampleEntryPageParams = () => useQueryStates(sampleEntryPageSearchParams);

export const useSampleEntryListQuery = () =>
  useQuery(sampleEntryListOptions(toSampleEntryQuery(useSampleEntryPageParams()[0])));

export const useNextSampleEntryCodeQuery = (isEnabled: boolean) =>
  useQuery({ ...sampleEntryNextCodeOptions(), enabled: isEnabled });

/** The entry marked on the list after a write (QT-93 a, b), kept in the URL with the filters. */
export const useSelectedSampleEntry = () => {
  const [params, setParams] = useSampleEntryPageParams();
  const select = (id: string | null): void => {
    void setParams({ [SELECTED_SAMPLE_ENTRY_PARAM]: id });
  };
  return { selectedId: params[SELECTED_SAMPLE_ENTRY_PARAM], select };
};

/** QT-04: shared accounts in use, and those the lines of `entry` already hold. */
export const useLineAccountChoicesQuery = (entry: ISampleEntry | null) =>
  useQuery({
    ...accountListOptions({}),
    select: (accounts) =>
      composeChoices(
        accounts.map((account) => ({
          ...account,
          isChoice: !account.isOwn && account.status === ECatalogStatus.Active,
        })),
        getLineAccountRefs(entry),
      ),
  });

/** Bảng 4.11a dòng 3: voucher types in use, and the one the entry holds. */
export const useVoucherTypeChoicesQuery = (entry: ISampleEntry | null) =>
  useQuery({
    ...voucherTypeListOptions({ status: EVoucherTypeStatusFilter.All }),
    select: (types) =>
      composeChoices(
        types.map((type) => ({ ...type, isChoice: type.status === ECatalogStatus.Active })),
        entry?.voucherType ? [entry.voucherType] : [],
      ),
  });

/** Bảng 4.11a dòng 4: expense items in use, and the one the entry holds. */
export const useExpenseItemChoices = (entry: ISampleEntry | null) => {
  const query = useExpenseItemListQuery();
  const choices = composeChoices(
    (query.data ?? []).map((item) => ({
      ...item,
      isChoice: item.status === EExpenseItemStatus.Active,
    })),
    entry?.expenseItem ? [entry.expenseItem] : [],
  );
  return { ...query, choices };
};

/** The filters "Loại chứng từ" and "Hạng mục chi phí" offer every row, stopped ones too. */
export const useSampleEntryFilterChoices = () => {
  const types = useQuery(voucherTypeListOptions({ status: EVoucherTypeStatusFilter.All })).data;
  const items = useExpenseItemListQuery().data;
  const all = <TRow extends ISampleEntryRef>(rows: readonly TRow[] = []) =>
    composeChoices(
      rows.map((row) => ({ ...row, isChoice: true })),
      [],
    );
  return { voucherTypes: all(types), expenseItems: all(items) };
};

/**
 * A write on the entries, then the entries read again before `onDone` runs. `onDone` lives here,
 * not in `mutate`: TanStack drops the callbacks of `mutate` once its component is gone.
 */
const useSampleEntryWrite = <TVariables, TData>(
  mutationFn: (variables: TVariables) => Promise<TData>,
  onDone: (data: TData, variables: TVariables) => void,
) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: async (data, variables) => {
      // The suggestions of FIN-13 come from the entries in use (4.11 luồng ngừng dùng bước 1).
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: sampleEntryKeys.all }),
        queryClient.invalidateQueries({ queryKey: journalEntryKeys.all }),
      ]);
      onDone(data, variables);
    },
  });
};

export const useCreateSampleEntryMutation = (onDone: (saved: ISampleEntry) => void) =>
  useSampleEntryWrite(createSampleEntry, onDone);

export const useUpdateSampleEntryMutation = (onDone: (saved: ISampleEntry) => void) =>
  useSampleEntryWrite(updateSampleEntry, onDone);

export const useDeactivateSampleEntryMutation = (onDone: (saved: ISampleEntry) => void) =>
  useSampleEntryWrite(deactivateSampleEntry, onDone);

export const useReactivateSampleEntryMutation = (onDone: (saved: ISampleEntry) => void) =>
  useSampleEntryWrite(reactivateSampleEntry, onDone);

export const useDeleteSampleEntryMutation = (onDone: () => void) =>
  useSampleEntryWrite(deleteSampleEntry, onDone);
