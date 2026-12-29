import { uploadFile } from '@/features/stored-file';
import { apiClient, BACKEND_PROXY_PATH, emptyResponseSchema } from '@/lib';

import {
  controlSettingsSchema,
  policyYearSchema,
  regulationDetailSchema,
  regulationListSchema,
  regulationOptionListSchema,
  regulationSchema,
} from './schemas';

import type {
  EAccountingPolicyKey,
  EControlSettingKey,
  IAccountingPolicyYear,
  IAccountingRegulation,
  IAccountingRegulationDetail,
  IApplyPolicyYearInput,
  IChangeCeoOptionInput,
  IChangeControlSettingInput,
  IControlSettings,
  IRegulationInput,
  IRegulationOption,
  IRegulationQuery,
  IUpdatePolicyChoiceInput,
  IUpdateRegulationInput,
  IUploadedStoredFile,
} from '@finny/shared';

const REGULATIONS = '/accounting-regulations';
const POLICIES = '/accounting-policies';
const SETTINGS = '/control-settings';

const regulationPath = (id: string): string => `${REGULATIONS}/${encodeURIComponent(id)}`;
const yearPath = (fiscalYearId: string): string =>
  `${POLICIES}/${encodeURIComponent(fiscalYearId)}`;

const write = (method: string, body?: unknown) => ({
  method,
  ...(body === undefined ? {} : { body: JSON.stringify(body) }),
});

export const getRegulations = async (
  query: IRegulationQuery,
  signal?: AbortSignal,
): Promise<IAccountingRegulation[]> => {
  const search = new URLSearchParams();
  if (query.topic) search.set('topic', query.topic);
  if (query.isMissingFile) search.set('isMissingFile', 'true');
  const suffix = search.size > 0 ? `?${search.toString()}` : '';
  return apiClient(`${REGULATIONS}${suffix}`, regulationListSchema, { signal });
};

export const getRegulation = async (
  id: string,
  signal?: AbortSignal,
): Promise<IAccountingRegulationDetail> =>
  apiClient(regulationPath(id), regulationDetailSchema, { signal });

export const getRegulationOptions = async (signal?: AbortSignal): Promise<IRegulationOption[]> =>
  apiClient(`${REGULATIONS}/options`, regulationOptionListSchema, { signal });

/** Where the signed file, or one it replaced, is downloaded. */
export const composeRegulationFileUrl = (id: string, fileId: string): string =>
  `${BACKEND_PROXY_PATH}${regulationPath(id)}/files/${encodeURIComponent(fileId)}`;

/** Quy chế bước 2: the signed file, kept until the regulation is saved (Bảng 4.7a row 7). */
export const uploadRegulationFile = async (file: File): Promise<IUploadedStoredFile> =>
  uploadFile(`${REGULATIONS}/attachments/upload`, file);

export const createRegulation = async (input: IRegulationInput): Promise<IAccountingRegulation> =>
  apiClient(REGULATIONS, regulationSchema, write('POST', input));

export const updateRegulation = async ({
  id,
  input,
}: {
  id: string;
  input: IUpdateRegulationInput;
}): Promise<IAccountingRegulation> =>
  apiClient(regulationPath(id), regulationSchema, write('PATCH', input));

export const deleteRegulation = async ({
  id,
  expectedUpdatedAt,
}: {
  id: string;
  expectedUpdatedAt: string;
}): Promise<void> => {
  const search = new URLSearchParams({ expectedUpdatedAt });
  return apiClient(
    `${regulationPath(id)}?${search.toString()}`,
    emptyResponseSchema,
    write('DELETE'),
  );
};

export const getPolicyYear = async (
  fiscalYearId: string,
  signal?: AbortSignal,
): Promise<IAccountingPolicyYear> =>
  apiClient(yearPath(fiscalYearId), policyYearSchema, { signal });

export const applyPolicyYear = async ({
  fiscalYearId,
  input,
}: {
  fiscalYearId: string;
  input: IApplyPolicyYearInput;
}): Promise<IAccountingPolicyYear> =>
  apiClient(`${yearPath(fiscalYearId)}/apply`, policyYearSchema, write('POST', input));

export const updatePolicyChoice = async ({
  fiscalYearId,
  key,
  input,
}: {
  fiscalYearId: string;
  key: EAccountingPolicyKey;
  input: IUpdatePolicyChoiceInput;
}): Promise<IAccountingPolicyYear> =>
  apiClient(`${yearPath(fiscalYearId)}/${key}`, policyYearSchema, write('PATCH', input));

export const getControlSettings = async (signal?: AbortSignal): Promise<IControlSettings> =>
  apiClient(SETTINGS, controlSettingsSchema, { signal });

export const changeControlParameter = async ({
  key,
  input,
}: {
  key: EControlSettingKey;
  input: IChangeControlSettingInput;
}): Promise<IControlSettings> =>
  apiClient(`${SETTINGS}/parameters/${key}`, controlSettingsSchema, write('PATCH', input));

export const changeCeoOption = async ({
  key,
  input,
}: {
  key: EControlSettingKey;
  input: IChangeCeoOptionInput;
}): Promise<IControlSettings> =>
  apiClient(`${SETTINGS}/ceo-options/${key}`, controlSettingsSchema, write('PATCH', input));
