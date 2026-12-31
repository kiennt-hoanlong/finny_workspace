import { EVoucherTypeStatusFilter } from '@finny/shared';
import { useIsMutating, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useQueryStates } from 'nuqs';

import { refreshAfterWrite } from '@/lib';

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
  mutationKey?: readonly string[],
) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey,
    mutationFn,
    onSuccess: async (data, variables) => {
      await refreshAfterWrite(queryClient, [voucherTypeKeys.all]);
      onDone(data, variables);
    },
  });
};

/** `onDone` also gets what was sent, the very object: it tells one save from another. */
export const useCreateVoucherTypeMutation = (
  onDone: (saved: IVoucherTypeDetail, sent: object) => void,
) => useVoucherTypeWrite(createVoucherType, onDone);

export const useUpdateVoucherTypeMutation = (
  onDone: (saved: IVoucherTypeDetail, sent: object) => void,
) => useVoucherTypeWrite(updateVoucherType, onDone, voucherTypeKeys.save());

/** A save of the type is on its way, the one of a form left since included. */
export const useIsSavingVoucherType = (id: string | null): boolean =>
  useIsMutating({
    mutationKey: voucherTypeKeys.save(),
    predicate: ({ state }) => (state.variables as { id: string } | undefined)?.id === id,
  }) > 0;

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
