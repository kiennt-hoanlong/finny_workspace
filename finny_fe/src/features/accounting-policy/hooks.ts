import { useRef } from 'react';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useQueryStates } from 'nuqs';

import {
  applyPolicyYear,
  changeCeoOption,
  changeControlParameter,
  createRegulation,
  deleteRegulation,
  updatePolicyChoice,
  updateRegulation,
  uploadRegulationFile,
} from './api';
import {
  accountingPolicyKeys,
  controlSettingsOptions,
  policyYearOptions,
  regulationDetailOptions,
  regulationListOptions,
  regulationPickerOptions,
} from './queries';
import { accountingPolicySearchParams, toRegulationQuery } from './search-params';

import type { IAccountingRegulation, IRegulationInput } from '@finny/shared';

import type { TRegulationFormValues } from './schemas';

export const useAccountingPolicyParams = () => useQueryStates(accountingPolicySearchParams);

export const useRegulationListQuery = () => {
  const [params] = useAccountingPolicyParams();
  return useQuery(regulationListOptions(toRegulationQuery(params)));
};

export const useRegulationDetailQuery = (id: string) => useQuery(regulationDetailOptions(id));

export const useRegulationOptionsQuery = () => useQuery(regulationPickerOptions());

export const usePolicyYearQuery = (fiscalYearId: string) =>
  useQuery(policyYearOptions(fiscalYearId));

export const useControlSettingsQuery = () => useQuery(controlSettingsOptions());

/** Reads every part of the screen again after a write, here or on the screen of requests. */
export const useRefreshAccountingPolicy = () => {
  const queryClient = useQueryClient();
  return async () => queryClient.invalidateQueries({ queryKey: accountingPolicyKeys.all });
};

const toRegulationInput = (
  values: TRegulationFormValues,
  signedFileId: string | null,
): IRegulationInput => ({
  documentNo: values.documentNo,
  issuedOn: values.issuedOn,
  appliesFrom: values.appliesFrom,
  topic: values.topic,
  content: values.content,
  signedFileId,
});

/**
 * "Lưu" of the add or edit form (Quy chế bước 2, 3). The picked file is stored first, then the
 * regulation is saved with its id (3f, 3g keep the form); a file stored once is not stored again
 * when the save is tried again.
 */
export const useSaveRegulationMutation = (
  id: string | null,
  onSaved: (saved: IAccountingRegulation) => void,
) => {
  const refresh = useRefreshAccountingPolicy();
  const uploaded = useRef(new Map<File, string>());
  const resolveFileId = async (file: TRegulationFormValues['signedFile']) => {
    if (!(file instanceof File)) return file?.id ?? null;
    const storedFileId =
      uploaded.current.get(file) ?? (await uploadRegulationFile(file)).storedFileId;
    uploaded.current.set(file, storedFileId);
    return storedFileId;
  };
  return useMutation({
    mutationFn: async (values: TRegulationFormValues) => {
      const input = toRegulationInput(values, await resolveFileId(values.signedFile));
      return id ? updateRegulation({ id, input }) : createRegulation(input);
    },
    onSuccess: async (saved) => {
      await refresh();
      onSaved(saved);
    },
  });
};

export const useDeleteRegulationMutation = (onDone: () => void) => {
  const refresh = useRefreshAccountingPolicy();
  return useMutation({
    mutationFn: deleteRegulation,
    onSuccess: async () => {
      await refresh();
      onDone();
    },
  });
};

export const useApplyPolicyYearMutation = (onDone: () => void) => {
  const refresh = useRefreshAccountingPolicy();
  return useMutation({
    mutationFn: applyPolicyYear,
    onSuccess: async () => {
      await refresh();
      onDone();
    },
  });
};

export const useUpdatePolicyChoiceMutation = (onDone: () => void) => {
  const refresh = useRefreshAccountingPolicy();
  return useMutation({
    mutationFn: updatePolicyChoice,
    onSuccess: async () => {
      await refresh();
      onDone();
    },
  });
};

/** With the confirmation off: the value applies at once (Tham số bước 3). */
export const useChangeParameterMutation = (onDone: () => void) => {
  const refresh = useRefreshAccountingPolicy();
  return useMutation({
    mutationFn: changeControlParameter,
    onSuccess: async () => {
      await refresh();
      onDone();
    },
  });
};

export const useChangeCeoOptionMutation = (onDone: () => void) => {
  const refresh = useRefreshAccountingPolicy();
  return useMutation({
    mutationFn: changeCeoOption,
    onSuccess: async () => {
      await refresh();
      onDone();
    },
  });
};
