import { EApiErrorCode } from '@finny/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { hasErrorCode, refreshAfterWrite } from '@/lib';

import { createPartnerGroup, deletePartnerGroup, updatePartnerGroup } from './api';
import { partnerGroupKeys, partnerGroupListOptions } from './queries';

import type { IPartnerGroup } from '@finny/shared';
import type { QueryClient } from '@tanstack/react-query';

import type { TPartnerGroupFilter } from './types';

/** Every group, by code. A form that offers groups asks for `{ isActive: true }`. */
export const usePartnerGroupsQuery = (filter: TPartnerGroupFilter = {}) =>
  useQuery(partnerGroupListOptions(filter));

/** A partner was refused over a group that left the catalog: its form offers the groups of today. */
export const readGroupsAfterRefusal = (queryClient: QueryClient, error: unknown): void => {
  if (!hasErrorCode(error, EApiErrorCode.PartnerGroupUnavailable)) return;
  void queryClient.invalidateQueries({ queryKey: partnerGroupKeys.lists() });
};

/**
 * A write to a group: the partners it belongs to show its code and its name, so whatever is on
 * screen is read again. After a refusal the groups are read again too: one was changed or deleted
 * meanwhile, or took a partner. That read is not waited for: the refusal is told at once. `onDone`
 * comes last, even once the page was left (`useUpdatePartnerMutation`).
 */
const usePartnerGroupWrite = <TVariables, TWritten>(
  mutationFn: (variables: TVariables) => Promise<TWritten>,
  onDone: (written: TWritten) => void,
) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: async (written) => {
      await refreshAfterWrite(queryClient, [partnerGroupKeys.all]);
      onDone(written);
    },
    onError: () => {
      void queryClient.invalidateQueries({ queryKey: partnerGroupKeys.all });
    },
  });
};

export const useCreatePartnerGroupMutation = (onDone: (added: IPartnerGroup) => void) =>
  usePartnerGroupWrite(createPartnerGroup, onDone);

export const useUpdatePartnerGroupMutation = (onDone: (saved: IPartnerGroup) => void) =>
  usePartnerGroupWrite(updatePartnerGroup, onDone);

export const useDeletePartnerGroupMutation = (onDone: () => void) =>
  usePartnerGroupWrite(deletePartnerGroup, onDone);
