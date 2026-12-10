import { queryOptions } from '@tanstack/react-query';

import {
  getBanks,
  getPartnerBankAccounts,
  getPartnerById,
  getPartnerDuplicates,
  getPartnerGroups,
  getPartners,
} from './api';

import type {
  IPartnerDuplicateQuery,
  IPartnerGroupListQuery,
  IPartnerListQuery,
} from '@finny/shared';

export const partnerKeys = {
  all: ['partners'] as const,
  lists: () => [...partnerKeys.all, 'list'] as const,
  list: (filter: IPartnerListQuery) => [...partnerKeys.lists(), filter] as const,
  detail: (id: string) => [...partnerKeys.all, 'detail', id] as const,
  duplicates: (filter: IPartnerDuplicateQuery) =>
    [...partnerKeys.all, 'duplicates', filter] as const,
  bankAccounts: (id: string) => [...partnerKeys.all, 'bank-accounts', id] as const,
};

export const bankKeys = {
  all: ['banks'] as const,
};

export const partnerGroupKeys = {
  all: ['partner-groups'] as const,
  lists: () => [...partnerGroupKeys.all, 'list'] as const,
  list: (filter: IPartnerGroupListQuery) => [...partnerGroupKeys.lists(), filter] as const,
};

export const partnerListOptions = (filter: IPartnerListQuery) =>
  queryOptions({ queryKey: partnerKeys.list(filter), queryFn: async () => getPartners(filter) });

export const partnerDetailOptions = (id: string) =>
  queryOptions({ queryKey: partnerKeys.detail(id), queryFn: async () => getPartnerById(id) });

export const partnerDuplicateListOptions = (filter: IPartnerDuplicateQuery) =>
  queryOptions({
    queryKey: partnerKeys.duplicates(filter),
    queryFn: async () => getPartnerDuplicates(filter),
  });

export const partnerGroupListOptions = (filter: IPartnerGroupListQuery) =>
  queryOptions({
    queryKey: partnerGroupKeys.list(filter),
    queryFn: async () => getPartnerGroups(filter),
  });

export const bankListOptions = queryOptions({
  queryKey: bankKeys.all,
  queryFn: getBanks,
  // The catalogue changes with a release, not while the app is open.
  staleTime: Infinity,
});

export const partnerBankAccountListOptions = (partnerId: string) =>
  queryOptions({
    queryKey: partnerKeys.bankAccounts(partnerId),
    queryFn: async () => getPartnerBankAccounts(partnerId),
  });
