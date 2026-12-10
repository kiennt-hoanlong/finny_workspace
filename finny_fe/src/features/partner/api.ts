import { PARTNER_SEARCH_MAX_LENGTH } from '@finny/shared';

import { apiClient, emptyResponseSchema } from '@/lib';

import {
  bankListSchema,
  partnerBankAccountListSchema,
  partnerBankAccountSchema,
  partnerDuplicatePageSchema,
  partnerGroupPageSchema,
  partnerGroupSchema,
  partnerPageSchema,
  partnerSchema,
} from './schemas';

import type {
  IAddPartnerAliasInput,
  IBank,
  ICreatePartnerGroupInput,
  ICreatePartnerInput,
  IMergePartnersInput,
  IPartner,
  IPartnerBankAccount,
  IPartnerDuplicateGroup,
  IPartnerDuplicateQuery,
  IPartnerGroup,
  IPartnerGroupListQuery,
  IPartnerListQuery,
  IUpdatePartnerGroupInput,
  IUpdatePartnerInput,
} from '@finny/shared';

import type { IPaginatedResponse } from '@/lib';

import type {
  ICreatePartnerBankAccountVariables,
  IPartnerBankAccountRef,
  IUpdatePartnerBankAccountVariables,
  IUpdateVariables,
} from './types';

type TQueryValue = string | number | boolean | undefined;

const toPage = (page: number): number => (Number.isInteger(page) && page > 1 ? page : 1);

/**
 * The query string of a list filter. A value left out is not sent, so the backend default applies.
 * A filter often comes from the URL: a hand-edited page or search text is kept inside what the
 * backend accepts.
 */
const toQueryString = ({ page, q, ...filters }: Record<string, TQueryValue>): string => {
  const query = new URLSearchParams();
  const params = {
    ...filters,
    page: typeof page === 'number' ? toPage(page) : undefined,
    q: typeof q === 'string' ? q.trim().slice(0, PARTNER_SEARCH_MAX_LENGTH) : undefined,
  };
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== '') query.set(key, String(value));
  });
  const text = query.toString();
  return text ? `?${text}` : '';
};

export const getPartners = async (
  filter: IPartnerListQuery,
): Promise<IPaginatedResponse<IPartner>> =>
  apiClient(`/partners${toQueryString({ ...filter })}`, partnerPageSchema);

export const getPartnerById = async (id: string): Promise<IPartner> =>
  apiClient(`/partners/${encodeURIComponent(id)}`, partnerSchema);

export const createPartner = async (input: ICreatePartnerInput): Promise<IPartner> =>
  apiClient('/partners', partnerSchema, { method: 'POST', body: JSON.stringify(input) });

/** A field left out keeps its value; `groupIds` replaces the groups. The code never changes here. */
export const updatePartner = async ({
  id,
  input,
}: IUpdateVariables<IUpdatePartnerInput>): Promise<IPartner> =>
  apiClient(`/partners/${encodeURIComponent(id)}`, partnerSchema, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });

/** Partners that share a tax code, a page of tax codes at a time. */
export const getPartnerDuplicates = async (
  filter: IPartnerDuplicateQuery,
): Promise<IPaginatedResponse<IPartnerDuplicateGroup>> =>
  apiClient(`/partners/duplicates${toQueryString({ ...filter })}`, partnerDuplicatePageSchema);

/** Folds `input.sourceIds` into the partner `id`, and answers with that partner. */
export const mergePartners = async ({
  id,
  input,
}: IUpdateVariables<IMergePartnersInput>): Promise<IPartner> =>
  apiClient(`/partners/${encodeURIComponent(id)}/merge`, partnerSchema, {
    method: 'POST',
    body: JSON.stringify(input),
  });

/**
 * Adds a name the partner is known by, and answers with the partner. A name it already carries,
 * as its name or an alias, changes nothing.
 */
export const addPartnerAlias = async ({
  id,
  input,
}: IUpdateVariables<IAddPartnerAliasInput>): Promise<IPartner> =>
  apiClient(`/partners/${encodeURIComponent(id)}/aliases`, partnerSchema, {
    method: 'POST',
    body: JSON.stringify(input),
  });

export const getPartnerGroups = async (
  filter: IPartnerGroupListQuery,
): Promise<IPaginatedResponse<IPartnerGroup>> =>
  apiClient(`/partner-groups${toQueryString({ ...filter })}`, partnerGroupPageSchema);

export const createPartnerGroup = async (input: ICreatePartnerGroupInput): Promise<IPartnerGroup> =>
  apiClient('/partner-groups', partnerGroupSchema, {
    method: 'POST',
    body: JSON.stringify(input),
  });

export const updatePartnerGroup = async ({
  id,
  input,
}: IUpdateVariables<IUpdatePartnerGroupInput>): Promise<IPartnerGroup> =>
  apiClient(`/partner-groups/${encodeURIComponent(id)}`, partnerGroupSchema, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });

/** The bank catalogue, in the order of the bank names. */
export const getBanks = async (): Promise<IBank[]> => apiClient('/banks', bankListSchema);

const bankAccountsPath = (partnerId: string): string =>
  `/partners/${encodeURIComponent(partnerId)}/bank-accounts`;

const bankAccountPath = ({ partnerId, accountId }: IPartnerBankAccountRef): string =>
  `${bankAccountsPath(partnerId)}/${encodeURIComponent(accountId)}`;

/** The default account first. */
export const getPartnerBankAccounts = async (partnerId: string): Promise<IPartnerBankAccount[]> =>
  apiClient(bankAccountsPath(partnerId), partnerBankAccountListSchema);

export const createPartnerBankAccount = async ({
  partnerId,
  input,
}: ICreatePartnerBankAccountVariables): Promise<IPartnerBankAccount> =>
  apiClient(bankAccountsPath(partnerId), partnerBankAccountSchema, {
    method: 'POST',
    body: JSON.stringify(input),
  });

export const updatePartnerBankAccount = async ({
  input,
  ...account
}: IUpdatePartnerBankAccountVariables): Promise<IPartnerBankAccount> =>
  apiClient(bankAccountPath(account), partnerBankAccountSchema, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });

export const deletePartnerBankAccount = async (account: IPartnerBankAccountRef): Promise<void> =>
  apiClient(bankAccountPath(account), emptyResponseSchema, { method: 'DELETE' });
