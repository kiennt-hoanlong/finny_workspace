import { EPartnerImportStatus } from '@finny/shared';
import { queryOptions } from '@tanstack/react-query';

import {
  getBanks,
  getPartnerBankAccounts,
  getPartnerById,
  getPartnerCodeChangeById,
  getPartnerCodeChangePreview,
  getPartnerDuplicates,
  getPartnerGroups,
  getPartnerImportAssignedCodes,
  getPartnerImportById,
  getPartnerImportPendingRows,
  getPartnerImportRows,
  getPartnerImports,
  getPartnerMergeSuggestionById,
  getPartnerMergeSuggestions,
  getPartners,
  getPendingPartnerCodeChange,
} from './api';

import type {
  IPartnerDuplicateQuery,
  IPartnerGroupListQuery,
  IPartnerImport,
  IPartnerImportAssignedCodeQuery,
  IPartnerImportListQuery,
  IPartnerImportPendingRowQuery,
  IPartnerImportRowQuery,
  IPartnerListQuery,
  IPartnerMergeSuggestionListQuery,
} from '@finny/shared';
import type { QueryKey } from '@tanstack/react-query';

export const partnerKeys = {
  all: ['partners'] as const,
  lists: () => [...partnerKeys.all, 'list'] as const,
  list: (filter: IPartnerListQuery) => [...partnerKeys.lists(), filter] as const,
  detail: (id: string) => [...partnerKeys.all, 'detail', id] as const,
  duplicates: (filter: IPartnerDuplicateQuery) =>
    [...partnerKeys.all, 'duplicates', filter] as const,
  bankAccounts: (id: string) => [...partnerKeys.all, 'bank-accounts', id] as const,
  /** Under the partner's keys: whatever is done to the partner reads it again. */
  pendingCodeChange: (id: string) => [...partnerKeys.all, 'pending-code-change', id] as const,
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

/** How often an import that has not finished is read again. */
export const PARTNER_IMPORT_POLL_MS = 2000;

/** The import is waiting or running: its rows do not all have a result yet. */
export const isPartnerImportRunning = ({ status }: Pick<IPartnerImport, 'status'>): boolean =>
  status === EPartnerImportStatus.Pending || status === EPartnerImportStatus.Processing;

export const partnerImportKeys = {
  all: ['partner-imports'] as const,
  lists: () => [...partnerImportKeys.all, 'list'] as const,
  list: (filter: IPartnerImportListQuery) => [...partnerImportKeys.lists(), filter] as const,
  detail: (id: string) => [...partnerImportKeys.all, 'detail', id] as const,
  rows: (id: string, filter: IPartnerImportRowQuery) =>
    [...partnerImportKeys.detail(id), 'rows', filter] as const,
  assignedCodes: (id: string, filter: IPartnerImportAssignedCodeQuery) =>
    [...partnerImportKeys.detail(id), 'assigned-codes', filter] as const,
  pendingRows: () => [...partnerImportKeys.all, 'pending-rows'] as const,
  pendingRowList: (filter: IPartnerImportPendingRowQuery) =>
    [...partnerImportKeys.pendingRows(), filter] as const,
};

/** Whether `queryKey` is one of import `id`'s own: its detail, its rows or its codes given. */
export const isPartnerImportQueryOf = (queryKey: QueryKey, id: string): boolean =>
  partnerImportKeys.detail(id).every((part, index) => queryKey[index] === part);

/** Read again while an import of the page runs: its status and counts move. */
export const partnerImportListOptions = (filter: IPartnerImportListQuery) =>
  queryOptions({
    queryKey: partnerImportKeys.list(filter),
    queryFn: async () => getPartnerImports(filter),
    refetchInterval: ({ state }) =>
      state.data?.items.some(isPartnerImportRunning) ? PARTNER_IMPORT_POLL_MS : false,
  });

/** Read again until the import is completed or failed. */
export const partnerImportDetailOptions = (id: string) =>
  queryOptions({
    queryKey: partnerImportKeys.detail(id),
    queryFn: async () => getPartnerImportById(id),
    refetchInterval: ({ state }) =>
      state.data && isPartnerImportRunning(state.data) ? PARTNER_IMPORT_POLL_MS : false,
  });

export const partnerImportRowListOptions = (id: string, filter: IPartnerImportRowQuery) =>
  queryOptions({
    queryKey: partnerImportKeys.rows(id, filter),
    queryFn: async () => getPartnerImportRows(id, filter),
  });

export const partnerImportAssignedCodeListOptions = (
  id: string,
  filter: IPartnerImportAssignedCodeQuery,
) =>
  queryOptions({
    queryKey: partnerImportKeys.assignedCodes(id, filter),
    queryFn: async () => getPartnerImportAssignedCodes(id, filter),
  });

export const partnerImportPendingRowListOptions = (filter: IPartnerImportPendingRowQuery) =>
  queryOptions({
    queryKey: partnerImportKeys.pendingRowList(filter),
    queryFn: async () => getPartnerImportPendingRows(filter),
  });

export const partnerCodeChangeKeys = {
  all: ['partner-code-changes'] as const,
  detail: (id: string) => [...partnerCodeChangeKeys.all, 'detail', id] as const,
  /** The caller's working company is not in the key: switching it resets every query. */
  preview: () => [...partnerCodeChangeKeys.all, 'preview'] as const,
};

export const pendingPartnerCodeChangeOptions = (partnerId: string) =>
  queryOptions({
    queryKey: partnerKeys.pendingCodeChange(partnerId),
    queryFn: async () => getPendingPartnerCodeChange(partnerId),
  });

export const partnerCodeChangeDetailOptions = (id: string) =>
  queryOptions({
    queryKey: partnerCodeChangeKeys.detail(id),
    queryFn: async () => getPartnerCodeChangeById(id),
  });

export const partnerCodeChangePreviewOptions = queryOptions({
  queryKey: partnerCodeChangeKeys.preview(),
  queryFn: getPartnerCodeChangePreview,
});

export const partnerMergeSuggestionKeys = {
  all: ['partner-merge-suggestions'] as const,
  lists: () => [...partnerMergeSuggestionKeys.all, 'list'] as const,
  list: (filter: IPartnerMergeSuggestionListQuery) =>
    [...partnerMergeSuggestionKeys.lists(), filter] as const,
  detail: (id: string) => [...partnerMergeSuggestionKeys.all, 'detail', id] as const,
};

export const partnerMergeSuggestionListOptions = (filter: IPartnerMergeSuggestionListQuery) =>
  queryOptions({
    queryKey: partnerMergeSuggestionKeys.list(filter),
    queryFn: async () => getPartnerMergeSuggestions(filter),
  });

export const partnerMergeSuggestionDetailOptions = (id: string) =>
  queryOptions({
    queryKey: partnerMergeSuggestionKeys.detail(id),
    queryFn: async () => getPartnerMergeSuggestionById(id),
  });
