import { apiClient, emptyResponseSchema, withExpectedVersion } from '@/lib';

import {
  voucherAttachmentRuleSchema,
  voucherTypeDetailSchema,
  voucherTypeListSchema,
  voucherTypeSchema,
} from './schemas';

import type {
  IVoucherAttachmentRule,
  IVoucherType,
  IVoucherTypeDetail,
  IVoucherTypeInput,
  IVoucherTypeListQuery,
} from '@finny/shared';

import type {
  ICreateAttachmentRuleVariables,
  IDeleteAttachmentRuleVariables,
  IUpdateAttachmentRuleVariables,
  IUpdateVoucherTypeVariables,
  IVoucherTypeActionVariables,
} from './types';

const VOUCHER_TYPES = '/voucher-types';

const typePath = (id: string): string => `${VOUCHER_TYPES}/${encodeURIComponent(id)}`;

const rulesPath = (typeId: string): string => `${typePath(typeId)}/attachment-rules`;

const rulePath = (typeId: string, ruleId: string): string =>
  `${rulesPath(typeId)}/${encodeURIComponent(ruleId)}`;

const send = (method: string, body?: unknown) => ({
  method,
  ...(body === undefined ? {} : { body: JSON.stringify(body) }),
});

/** The types of the group by code, under the search and filters (4.10 bước 1). */
export const getVoucherTypes = async (
  query: IVoucherTypeListQuery,
  signal?: AbortSignal,
): Promise<IVoucherType[]> => {
  const search = new URLSearchParams();
  if (query.search) search.set('search', query.search);
  if (query.moduleCode) search.set('moduleCode', query.moduleCode);
  if (query.status) search.set('status', query.status);
  const suffix = search.size > 0 ? `?${search.toString()}` : '';
  return apiClient(`${VOUCHER_TYPES}${suffix}`, voucherTypeListSchema, { signal });
};

export const getVoucherType = async (
  id: string,
  signal?: AbortSignal,
): Promise<IVoucherTypeDetail> => apiClient(typePath(id), voucherTypeDetailSchema, { signal });

export const createVoucherType = async (input: IVoucherTypeInput): Promise<IVoucherTypeDetail> =>
  apiClient(VOUCHER_TYPES, voucherTypeDetailSchema, send('POST', input));

export const updateVoucherType = async ({
  id,
  input,
}: IUpdateVoucherTypeVariables): Promise<IVoucherTypeDetail> =>
  apiClient(typePath(id), voucherTypeDetailSchema, send('PATCH', input));

export const deactivateVoucherType = async ({
  id,
  expectedUpdatedAt,
}: IVoucherTypeActionVariables): Promise<IVoucherType> =>
  apiClient(`${typePath(id)}/deactivate`, voucherTypeSchema, send('POST', { expectedUpdatedAt }));

export const reactivateVoucherType = async ({
  id,
  expectedUpdatedAt,
}: IVoucherTypeActionVariables): Promise<IVoucherType> =>
  apiClient(`${typePath(id)}/reactivate`, voucherTypeSchema, send('POST', { expectedUpdatedAt }));

export const deleteVoucherType = async ({
  id,
  expectedUpdatedAt,
}: IVoucherTypeActionVariables): Promise<void> =>
  apiClient(
    withExpectedVersion(typePath(id), expectedUpdatedAt),
    emptyResponseSchema,
    send('DELETE'),
  );

/** 4.10 bước 5: a company's own rule. */
export const createAttachmentRule = async ({
  typeId,
  input,
}: ICreateAttachmentRuleVariables): Promise<IVoucherAttachmentRule> =>
  apiClient(rulesPath(typeId), voucherAttachmentRuleSchema, send('POST', input));

/** 4.10 bước 4: the shared rule or a company's own. */
export const updateAttachmentRule = async ({
  typeId,
  ruleId,
  input,
}: IUpdateAttachmentRuleVariables): Promise<IVoucherAttachmentRule> =>
  apiClient(rulePath(typeId, ruleId), voucherAttachmentRuleSchema, send('PATCH', input));

export const deleteAttachmentRule = async ({
  typeId,
  ruleId,
  expectedUpdatedAt,
}: IDeleteAttachmentRuleVariables): Promise<void> =>
  apiClient(
    withExpectedVersion(rulePath(typeId, ruleId), expectedUpdatedAt),
    emptyResponseSchema,
    send('DELETE'),
  );
