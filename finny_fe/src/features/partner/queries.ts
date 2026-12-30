import { EPartnerImportStatus } from '@finny/shared';
import { hashKey, infiniteQueryOptions, queryOptions } from '@tanstack/react-query';

import { HISTORY_PAGES } from '@/features/record-history';
import { isApiError, isWorkingCompanyChanging, KEPT_AFTER_WRITE } from '@/lib';

import {
  getBanks,
  getInternalCompanies,
  getPartnerAliases,
  getPartnerAttachmentRecords,
  getPartnerAttachments,
  getPartnerBalances,
  getPartnerBankAccounts,
  getPartnerById,
  getPartnerCodeChangeById,
  getPartnerCodeChangePreview,
  getPartnerCodeChanges,
  getPartnerCodeChangesWaitingForMe,
  getPartnerCompanySettings,
  getPartnerGroups,
  getPartnerHistory,
  getPartnerImportAccountNotes,
  getPartnerImportAssignedCodes,
  getPartnerImportById,
  getPartnerImportPendingRows,
  getPartnerImportRows,
  getPartnerImports,
  getPartnerMerges,
  getPartnerMergeSnapshot,
  getPartnerMergeSuggestionById,
  getPartnerMergeSuggestions,
  getPartnerProvenance,
  getPartners,
  getPartnerSettingAccounts,
  getPartnerUsage,
  getPendingPartnerCodeChange,
} from './api';

import type {
  IPartnerImport,
  IPartnerImportAccountNoteQuery,
  IPartnerImportAssignedCodeQuery,
  IPartnerImportListQuery,
  IPartnerImportPendingRowQuery,
  IPartnerImportRowQuery,
  IPartnerListQuery,
  IPartnerMergeSuggestionListQuery,
} from '@finny/shared';
import type { QueryFunctionContext, QueryKey } from '@tanstack/react-query';

import type { IHistoryRange } from '@/lib';

import type { IPartnerAttachmentRef, IPartnerMergeRef, TPartnerGroupFilter } from './types';

export const partnerKeys = {
  all: ['partners'] as const,
  lists: () => [...partnerKeys.all, 'list'] as const,
  list: (filter: IPartnerListQuery) => [...partnerKeys.lists(), filter] as const,
  detail: (id: string) => [...partnerKeys.all, 'detail', id] as const,
  balances: (id: string) => [...partnerKeys.all, 'balances', id] as const,
  bankAccounts: (id: string) => [...partnerKeys.all, 'bank-accounts', id] as const,
  companySettings: (id: string) => [...partnerKeys.all, 'company-settings', id] as const,
  settingAccounts: (id: string, companyId: string) =>
    [...partnerKeys.all, 'setting-accounts', id, companyId] as const,
  /** Under the partner's keys: whatever is done to the partner reads it again. */
  pendingCodeChange: (id: string) => [...partnerKeys.all, 'pending-code-change', id] as const,
  codeChanges: (id: string) => [...partnerKeys.all, 'code-changes', id] as const,
  aliases: (id: string) => [...partnerKeys.all, 'aliases', id] as const,
  attachments: (id: string) => [...partnerKeys.all, 'attachments', id] as const,
  attachmentRecords: ({ partnerId, attachmentId }: IPartnerAttachmentRef) =>
    [...partnerKeys.attachments(partnerId), 'records', attachmentId] as const,
  provenance: (id: string) => [...partnerKeys.all, 'provenance', id] as const,
  usage: (id: string) => [...partnerKeys.all, 'usage', id] as const,
  merges: (id: string) => [...partnerKeys.all, 'merges', id] as const,
  mergeSnapshot: ({ partnerId, mergeId }: IPartnerMergeRef) =>
    [...partnerKeys.merges(partnerId), 'snapshot', mergeId] as const,
  histories: (id: string) => [...partnerKeys.all, 'history', id] as const,
  history: (id: string, range: IHistoryRange) => [...partnerKeys.histories(id), range] as const,
};

export const bankKeys = {
  all: ['banks'] as const,
};

export const internalCompanyKeys = {
  all: ['internal-companies'] as const,
};

export const partnerGroupKeys = {
  all: ['partner-groups'] as const,
  lists: () => [...partnerGroupKeys.all, 'list'] as const,
  list: (filter: TPartnerGroupFilter) => [...partnerGroupKeys.lists(), filter] as const,
};

export const partnerListOptions = (filter: IPartnerListQuery) =>
  queryOptions({ queryKey: partnerKeys.list(filter), queryFn: async () => getPartners(filter) });

export const partnerDetailOptions = (id: string) =>
  queryOptions({ queryKey: partnerKeys.detail(id), queryFn: async () => getPartnerById(id) });

export const partnerBalanceListOptions = (id: string) =>
  queryOptions({
    queryKey: partnerKeys.balances(id),
    queryFn: async () => getPartnerBalances(id),
    // Every posting moves them: the question that shows them reads them each time it opens.
    staleTime: 0,
    gcTime: 0,
  });

/** Names join the partner on other pages: "Dùng đối tác này", an import, a merge. */
export const partnerAliasListOptions = (id: string) =>
  queryOptions({
    queryKey: partnerKeys.aliases(id),
    queryFn: async () => getPartnerAliases(id),
    staleTime: 0,
  });

/** Others attach files to it, and a merge brings some. */
export const partnerAttachmentListOptions = (id: string) =>
  queryOptions({
    queryKey: partnerKeys.attachments(id),
    queryFn: async () => getPartnerAttachments(id),
    staleTime: 0,
  });

/** Read each time it is opened: entries take a file and let it go on other pages. */
export const partnerAttachmentRecordsOptions = (attachment: IPartnerAttachmentRef) =>
  queryOptions({
    queryKey: partnerKeys.attachmentRecords(attachment),
    queryFn: async () => getPartnerAttachmentRecords(attachment),
    staleTime: 0,
  });

/** A code change, a merge and an import leave the partner an old code, on pages of their own. */
export const partnerProvenanceOptions = (id: string) =>
  queryOptions({
    queryKey: partnerKeys.provenance(id),
    queryFn: async () => getPartnerProvenance(id),
    staleTime: 0,
  });

/** Posting and reversing entries move it, on other pages. */
export const partnerUsageOptions = (id: string) =>
  queryOptions({
    queryKey: partnerKeys.usage(id),
    queryFn: async () => getPartnerUsage(id),
    staleTime: 0,
  });

/** Others decide them. */
export const partnerCodeChangeListOptions = (id: string) =>
  queryOptions({
    queryKey: partnerKeys.codeChanges(id),
    queryFn: async () => getPartnerCodeChanges(id),
    staleTime: 0,
  });

/** Accountants merge partners on other pages. */
export const partnerMergeListOptions = (id: string) =>
  queryOptions({
    queryKey: partnerKeys.merges(id),
    queryFn: async () => getPartnerMerges(id),
    staleTime: 0,
  });

/** Read each time it is opened: the vouchers moved are posted, or deleted, since. */
export const partnerMergeSnapshotOptions = (merge: IPartnerMergeRef) =>
  queryOptions({
    queryKey: partnerKeys.mergeSnapshot(merge),
    queryFn: async () => getPartnerMergeSnapshot(merge),
    staleTime: 0,
  });

export const partnerHistoryOptions = (id: string, range: IHistoryRange) =>
  infiniteQueryOptions({
    queryKey: partnerKeys.history(id, range),
    queryFn: async ({ pageParam }) => getPartnerHistory(id, range, pageParam),
    ...HISTORY_PAGES,
  });

/** Every group, by code, with its partners counted: they join and leave it on other pages. */
export const partnerGroupListOptions = (filter: TPartnerGroupFilter = {}) =>
  queryOptions({
    queryKey: partnerGroupKeys.list(filter),
    queryFn: async () => getPartnerGroups(filter),
    staleTime: 0,
  });

export const bankListOptions = queryOptions({
  queryKey: bankKeys.all,
  queryFn: getBanks,
  // The catalogue changes with a release, not while the app is open.
  staleTime: Infinity,
  meta: KEPT_AFTER_WRITE,
});

export const internalCompanyListOptions = queryOptions({
  queryKey: internalCompanyKeys.all,
  queryFn: getInternalCompanies,
  // Companies are added or stopped rarely, by an administrator.
  staleTime: 5 * 60_000,
});

export const partnerBankAccountListOptions = (partnerId: string) =>
  queryOptions({
    queryKey: partnerKeys.bankAccounts(partnerId),
    queryFn: async () => getPartnerBankAccounts(partnerId),
  });

export const partnerCompanySettingListOptions = (partnerId: string) =>
  queryOptions({
    queryKey: partnerKeys.companySettings(partnerId),
    queryFn: async () => getPartnerCompanySettings(partnerId),
  });

export const partnerSettingAccountListOptions = (partnerId: string, companyId: string) =>
  queryOptions({
    queryKey: partnerKeys.settingAccounts(partnerId, companyId),
    queryFn: async () => getPartnerSettingAccounts(partnerId, companyId),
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
  accountNotes: (id: string, filter: IPartnerImportAccountNoteQuery) =>
    [...partnerImportKeys.detail(id), 'account-notes', filter] as const,
  pendingRows: () => [...partnerImportKeys.all, 'pending-rows'] as const,
  pendingRowList: (filter: IPartnerImportPendingRowQuery) =>
    [...partnerImportKeys.pendingRows(), filter] as const,
};

const withoutPage = (part: unknown): unknown =>
  typeof part === 'object' && part !== null && !Array.isArray(part)
    ? { ...part, page: undefined }
    : part;

/**
 * Whether `queryKey` asks for the list of `listKey` on another page: the two keys differ in the
 * `page` of their filter and nothing else.
 */
export const isPageOfList = (queryKey: QueryKey, listKey: QueryKey): boolean =>
  hashKey(queryKey.map(withoutPage)) === hashKey(listKey.map(withoutPage));

/**
 * The read of a query that repeats on its own. While this tab moves its session to another
 * company, a turn keeps the data the query holds: the server could judge the read at the new
 * company and log a refusal the user never made (FIN-01 NFR 11).
 */
const readInTurn = async <TData>(
  { client, queryKey }: Pick<QueryFunctionContext, 'client' | 'queryKey'>,
  read: () => Promise<TData>,
): Promise<TData> =>
  (isWorkingCompanyChanging() ? client.getQueryData<TData>(queryKey) : undefined) ?? read();

/**
 * The next turn of a read that repeats, while `isRunning`. A refusal (4xx) stops it: asking again
 * gets the same answer, and the server logs each one (another tab may have moved the session). Told
 * by `fetchFailureReason`: `error` is cleared while the page keeps what it shows (`useRefusedReads`).
 */
const nextTurn = (isRunning: boolean, error: Error | null): number | false =>
  isRunning && !(isApiError(error) && error.status < 500) ? PARTNER_IMPORT_POLL_MS : false;

/** Read again while an import of the page runs: its status and counts move. */
export const partnerImportListOptions = (filter: IPartnerImportListQuery) =>
  queryOptions({
    queryKey: partnerImportKeys.list(filter),
    queryFn: async (context) => readInTurn(context, async () => getPartnerImports(filter)),
    refetchInterval: ({ state }) =>
      nextTurn(state.data?.items.some(isPartnerImportRunning) ?? false, state.fetchFailureReason),
  });

/** Read again until the import is completed or failed. */
export const partnerImportDetailOptions = (id: string) =>
  queryOptions({
    queryKey: partnerImportKeys.detail(id),
    queryFn: async (context) => readInTurn(context, async () => getPartnerImportById(id)),
    refetchInterval: ({ state }) =>
      nextTurn(state.data ? isPartnerImportRunning(state.data) : false, state.fetchFailureReason),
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

export const partnerImportAccountNoteListOptions = (
  id: string,
  filter: IPartnerImportAccountNoteQuery,
) =>
  queryOptions({
    queryKey: partnerImportKeys.accountNotes(id, filter),
    queryFn: async () => getPartnerImportAccountNotes(id, filter),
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
  waitingForMe: () => [...partnerCodeChangeKeys.all, 'waiting-for-me'] as const,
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
    // Others decide it, and its company stops and starts: opened again, it shows as it stands.
    staleTime: 0,
  });

export const partnerCodeChangePreviewOptions = queryOptions({
  queryKey: partnerCodeChangeKeys.preview(),
  queryFn: getPartnerCodeChangePreview,
});

/** Requests come and go with other people's decisions, and are withdrawn. */
export const partnerCodeChangesWaitingForMeOptions = queryOptions({
  queryKey: partnerCodeChangeKeys.waitingForMe(),
  queryFn: getPartnerCodeChangesWaitingForMe,
  staleTime: 0,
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
