import { EVoucherTypeStatusFilter } from '@finny/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useQueryStates } from 'nuqs';

import { journalEntryKeys } from '@/features/journal';
import { numberingRuleKeys } from '@/features/numbering-rule';

import {
  createAttachmentRule,
  createVoucherType,
  deactivateVoucherType,
  deleteAttachmentRule,
  deleteVoucherType,
  reactivateVoucherType,
  updateAttachmentRule,
  updateVoucherType,
} from './api';
import { SELECTED_VOUCHER_TYPE_PARAM } from './config';
import { voucherTypeDetailOptions, voucherTypeKeys, voucherTypeListOptions } from './queries';
import { toVoucherTypeQuery, voucherTypePageSearchParams } from './search-params';

import type { IVoucherAttachmentRule, IVoucherType, IVoucherTypeDetail } from '@finny/shared';

export const useVoucherTypePageParams = () => useQueryStates(voucherTypePageSearchParams);

export const useVoucherTypeListQuery = () =>
  useQuery(voucherTypeListOptions(toVoucherTypeQuery(useVoucherTypePageParams()[0])));

export const useVoucherTypeQuery = (id: string) => useQuery(voucherTypeDetailOptions(id));

/** The type marked on the list after a write (QT-93 a, b), kept in the URL with the filters. */
export const useSelectedVoucherType = () => {
  const [params, setParams] = useVoucherTypePageParams();
  const select = (id: string | null): void => {
    void setParams({ [SELECTED_VOUCHER_TYPE_PARAM]: id });
  };
  /** A type whose status changed: a filter that would hide it moves to its new status (QT-93 a). */
  const selectMoved = ({ id, status }: IVoucherType): void => {
    const isShown = params.status === EVoucherTypeStatusFilter.All || params.status === status;
    void setParams({
      [SELECTED_VOUCHER_TYPE_PARAM]: id,
      ...(isShown ? {} : { status }),
    });
  };
  return { selectedId: params[SELECTED_VOUCHER_TYPE_PARAM], select, selectMoved };
};

/**
 * A write on the types, then the types read again before `onDone` runs. `onDone` lives here, not
 * in `mutate`: TanStack drops the callbacks of `mutate` once its component is gone.
 */
const useVoucherTypeWrite = <TVariables, TData>(
  mutationFn: (variables: TVariables) => Promise<TData>,
  onDone: (data: TData, variables: TVariables) => void,
) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: async (data, variables) => {
      // The numbering screen lists the active types with their suggestions (4.17 bước 1), and the
      // entries show "Thiếu tệp" by the attachment rules (QT-46 e: gone at once when turned off).
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: voucherTypeKeys.all }),
        queryClient.invalidateQueries({ queryKey: numberingRuleKeys.all }),
        queryClient.invalidateQueries({ queryKey: journalEntryKeys.all }),
      ]);
      onDone(data, variables);
    },
  });
};

export const useCreateVoucherTypeMutation = (onDone: (saved: IVoucherTypeDetail) => void) =>
  useVoucherTypeWrite(createVoucherType, onDone);

export const useUpdateVoucherTypeMutation = (onDone: (saved: IVoucherTypeDetail) => void) =>
  useVoucherTypeWrite(updateVoucherType, onDone);

export const useDeactivateVoucherTypeMutation = (onDone: (saved: IVoucherType) => void) =>
  useVoucherTypeWrite(deactivateVoucherType, onDone);

export const useReactivateVoucherTypeMutation = (onDone: (saved: IVoucherType) => void) =>
  useVoucherTypeWrite(reactivateVoucherType, onDone);

export const useDeleteVoucherTypeMutation = (onDone: () => void) =>
  useVoucherTypeWrite(deleteVoucherType, onDone);

export const useCreateAttachmentRuleMutation = (onDone: (saved: IVoucherAttachmentRule) => void) =>
  useVoucherTypeWrite(createAttachmentRule, onDone);

export const useUpdateAttachmentRuleMutation = (onDone: (saved: IVoucherAttachmentRule) => void) =>
  useVoucherTypeWrite(updateAttachmentRule, onDone);

export const useDeleteAttachmentRuleMutation = (onDone: () => void) =>
  useVoucherTypeWrite(deleteAttachmentRule, onDone);
