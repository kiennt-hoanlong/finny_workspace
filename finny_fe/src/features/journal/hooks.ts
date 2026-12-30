import { EApiErrorCode } from '@finny/shared';
import {
  keepPreviousData,
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import { hasErrorCode, isAnswerLost, refreshAfterWrite } from '@/lib';

import {
  deleteJournalEntry,
  dismissImportMark,
  downloadJournalAttachment,
  postJournalEntry,
  updateJournalEntry,
  uploadJournalFile,
} from './api';
import { OUTDATED_ENTRY_CODES } from './entry-change-text';
import {
  accountingLookupsOptions,
  accountingOverviewOptions,
  bookEmployeeOptions,
  bookEmployeesOptions,
  bookFilterLookupsOptions,
  bookRateOptions,
  employeeLookupOptions,
  journalEntryCopyOptions,
  journalEntryDetailOptions,
  journalEntryKeys,
  journalEntryPreviewOptions,
  nextDocumentNumberOptions,
  partnerTermsOptions,
  postingSuggestionsOptions,
} from './queries';
import { useDraftSaves } from './use-draft-saves';
import { useSaveNewEntry } from './use-save-new-entry';

import type {
  IBookRateQuery,
  INextDocumentNumberQuery,
  IPostedJournalEntry,
  IPostingSuggestionQuery,
  IPreviewJournalEntryInput,
  ISavedJournalEntry,
  IUpdateJournalEntryInput,
} from '@finny/shared';

import type { IJournalEntryCopyQuery, IUpdateJournalEntryVariables } from './types';

/** A draft as its form sends it, but for the version it goes over. */
type TDraftContent = Omit<IUpdateJournalEntryInput, 'version'> & { id: string };

/**
 * The figures of the "Kế toán" page. Every screen of the group takes its periods from here:
 * `periods` holds all of them from the first one on Finny, newest first.
 * Pass `false` where the user may not see them: nothing is asked then.
 */
export const useAccountingOverviewQuery = (isEnabled = true) =>
  useQuery({ ...accountingOverviewOptions(), enabled: isEnabled });

/** The entry of a page, or of the form that edits a draft; `null` while the address gives no id. */
export const useJournalEntryQuery = (id: string | null) => useQuery(journalEntryDetailOptions(id));

/** Document types, currencies, fund sources, expense items, projects: what the selects offer. */
export const useAccountingLookupsQuery = () => useQuery(accountingLookupsOptions());

/** Pass a debounced `q`. The last answer stays on screen while the next one loads. */
export const useEmployeeLookupQuery = (q: string) =>
  useQuery({ ...employeeLookupOptions(q.trim()), placeholderData: keepPreviousData });

/** What "Bộ lọc khác" of the books offers, the rows out of use too (UC 4.7 bước 4 and 8). */
export const useBookFilterLookupsQuery = () => useQuery(bookFilterLookupsOptions());

/** The employees a filter of the books offers, resigned ones too. Pass a debounced `q`. */
export const useBookEmployeesQuery = (q: string) =>
  useQuery({ ...bookEmployeesOptions(q.trim()), placeholderData: keepPreviousData });

/** The employee an address names, or none; `null` while nobody has to be read. */
export const useBookEmployeeQuery = (id: string | null) => useQuery(bookEmployeeOptions(id));

/**
 * What saving the form would find, as it is being filled. Pass a debounced `input`, `null` until it
 * is complete enough to send. The last answer stays on screen while the next one loads.
 */
export const useJournalEntryPreviewQuery = (input: IPreviewJournalEntryInput | null) =>
  useQuery({ ...journalEntryPreviewOptions(input), placeholderData: keepPreviousData });

/** `null` until the form has both a document type and a document date. */
export const useNextDocumentNumberQuery = (query: INextDocumentNumberQuery | null) =>
  useQuery(nextDocumentNumberOptions(query));

/** `null` until the form has one of the three things to suggest from. */
export const usePostingSuggestionsQuery = (query: IPostingSuggestionQuery | null) =>
  useQuery(postingSuggestionsOptions(query));

/** The days of credit of these partners at the company of the session. */
export const usePartnerTermsQuery = (partnerIds: string[]) =>
  useQuery(partnerTermsOptions(partnerIds));

/** What each fund source holds on a day, in the order asked for. No two of `queries` are the same. */
export const useBookRateQueries = (queries: IBookRateQuery[]) =>
  useQueries({ queries: queries.map((query) => bookRateOptions(query)) });

/** "Nhân bản" and "Lập lại bút toán đúng"; `null` for a form that starts empty. */
export const useJournalEntryCopyQuery = (query: IJournalEntryCopyQuery | null) =>
  useQuery(journalEntryCopyOptions(query));

/**
 * Reads the entries again after a write, then calls `onDone`. It lives here, not in `mutate`:
 * TanStack drops the callbacks of `mutate` once its component is gone, and a page left while it
 * saves still says that it is done. Also reads them after a write refused because the entry is no
 * longer what the page read: someone saved, posted or deleted it since. Once a draft was deleted
 * they are read when a page next asks: now, the page would say it is not there in place of who
 * deleted it.
 */
const useJournalEntryRefresh = <TSaved = unknown>(onDone?: (saved: TSaved) => void) => {
  const queryClient = useQueryClient();
  const refresh = async (): Promise<void> =>
    queryClient.invalidateQueries({ queryKey: journalEntryKeys.all });
  const refreshWhenOutdated = (error: Error): void => {
    if (hasErrorCode(error, EApiErrorCode.JournalEntryRemoved)) {
      void queryClient.invalidateQueries({ queryKey: journalEntryKeys.all, refetchType: 'none' });
      return;
    }
    if (hasErrorCode(error, ...OUTDATED_ENTRY_CODES)) void refresh();
  };
  return {
    onSuccess: async (saved: TSaved): Promise<void> => {
      await refreshAfterWrite(queryClient, [journalEntryKeys.all]);
      onDone?.(saved);
    },
    onError: refreshWhenOutdated,
  };
};

/** Saves a new draft; with `post`, posts it too. One form makes one entry (`useSaveNewEntry`). */
export const useCreateJournalEntryMutation = (onDone?: (saved: ISavedJournalEntry) => void) => {
  const { save, startNext } = useSaveNewEntry();
  const { onSuccess, onError } = useJournalEntryRefresh(onDone);
  return useMutation({
    mutationFn: save,
    onSuccess: async (saved) => {
      startNext();
      await onSuccess(saved);
    },
    onError,
  });
};

/** Saves a draft over the version its form was filled from, as often as asked (`useDraftSaves`). */
export const useUpdateJournalEntryMutation = (onDone?: (saved: ISavedJournalEntry) => void) => {
  const { save } = useDraftSaves<TDraftContent>(async ({ input: { id, ...input }, version }) =>
    updateJournalEntry({ id, input: { ...input, version } }),
  );
  return useMutation({
    mutationFn: async ({ id, input: { version, ...input } }: IUpdateJournalEntryVariables) =>
      save({ id, ...input }, version),
    ...useJournalEntryRefresh(onDone),
  });
};

/** The draft itself is not read again: its page would say it is not there before it closes. */
export const useDeleteJournalEntryMutation = (onDone?: () => void) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteJournalEntry,
    onSuccess: async (_none, { id }) => {
      await refreshAfterWrite(queryClient, [journalEntryKeys.all], journalEntryKeys.detail(id));
      onDone?.();
    },
    onError: useJournalEntryRefresh().onError,
  });
};

/** Takes the mark of a file off a draft, which stays as it is: a form open on it still saves. */
export const useDismissImportMarkMutation = (onDone?: () => void) =>
  useMutation({ mutationFn: dismissImportMark, ...useJournalEntryRefresh(onDone) });

interface IPostingAnswers {
  onPosted: (posted: IPostedJournalEntry) => void;
  /** `version`: of the draft it was asked for. */
  onRefused: (error: Error, version: number) => void;
}

/**
 * A refusal lists everything wrong at once: `readJournalIssues(error)`. A posting whose answer never
 * came may have been carried out: the entry is read again, for its page to show what became of it.
 */
export const usePostJournalEntryMutation = ({
  onPosted,
  onRefused,
}: Partial<IPostingAnswers> = {}) => {
  const queryClient = useQueryClient();
  const { onSuccess, onError } = useJournalEntryRefresh(onPosted);
  return useMutation({
    mutationFn: postJournalEntry,
    onSuccess,
    onError: (error, { version }) => {
      onError(error);
      if (isAnswerLost(error)) {
        void queryClient.invalidateQueries({ queryKey: journalEntryKeys.all });
      }
      onRefused?.(error, version);
    },
  });
};

/** Only keeps the file: no entry changes until it is saved with the file in its list. */
export const useUploadJournalFileMutation = () => useMutation({ mutationFn: uploadJournalFile });

/** Gives the bytes; the page hands them to the browser with `showBlob` or `saveBlob`. */
export const useDownloadJournalAttachmentMutation = () =>
  useMutation({ mutationFn: downloadJournalAttachment });
