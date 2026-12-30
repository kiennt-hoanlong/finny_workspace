import { GENERAL_JOURNAL_SEARCH_MAX_LENGTH, IDEMPOTENCY_KEY_HEADER } from '@finny/shared';

import { apiClient, apiFileClient } from '@/lib';

import {
  cancelledEntriesPrintSchema,
  generalJournalPageSchema,
  generalJournalPrintSchema,
  journalEntryListPageSchema,
  journalEntryPrintSchema,
  journalHistorySchema,
  ledgerIntegritySchema,
  misaExportCheckSchema,
  misaExportPageSchema,
  misaExportSchema,
  misaNewPartnersSchema,
} from './schemas';

import type {
  ICancelledEntriesPrint,
  ICancelledEntriesPrintInput,
  IGeneralJournalPrint,
  IGeneralJournalQuery,
  IJournalEntryListItem,
  IJournalEntryListQuery,
  IJournalEntryPrint,
  IJournalHistoryEntry,
  ILedgerIntegrity,
  IMisaExport,
  IMisaExportCheck,
  IMisaExportInput,
  IMisaExportListQuery,
  IMisaNewPartners,
  TGeneralJournalPrintInput,
} from '@finny/shared';

import type { IPaginatedResponse } from '@/lib';

import type {
  ICreateMisaExportVariables,
  IGeneralJournalPage,
  IJournalEntryPrintVariables,
} from './types';

const GENERAL_JOURNAL_PATH = '/general-journal';
const JOURNAL_ENTRIES_PATH = '/journal-entries';
const MISA_EXPORTS_PATH = '/misa-exports';
const LEDGER_INTEGRITY_PATH = '/ledger/integrity';

type TQueryValue = string | number | boolean | undefined;

/**
 * A filter left out, empty or `false` is not sent: a mark that is off asks for every row. The
 * search text goes trimmed, and cut to what the backend takes.
 */
const pickFilters = ({ q, ...filters }: Record<string, TQueryValue>): [string, TQueryValue][] => {
  const params: Record<string, TQueryValue> = {
    ...filters,
    q: typeof q === 'string' ? q.trim().slice(0, GENERAL_JOURNAL_SEARCH_MAX_LENGTH) : undefined,
  };
  return Object.entries(params).filter(
    ([, value]) => value !== undefined && value !== '' && value !== false,
  );
};

const toQueryString = (params: Record<string, TQueryValue>): string => {
  const query = new URLSearchParams();
  pickFilters(params).forEach(([key, value]) => query.set(key, String(value)));
  const text = query.toString();
  return text ? `?${text}` : '';
};

/**
 * "Sổ Nhật ký chung" (UC 4.7 bước 2): the lines of the posted entries, in the order of QT-38, with
 * the totals of every line the filters keep. Without a period or a range: the current period.
 */
export const getGeneralJournal = async (
  query: IGeneralJournalQuery,
): Promise<IGeneralJournalPage> =>
  apiClient(`${GENERAL_JOURNAL_PATH}${toQueryString({ ...query })}`, generalJournalPageSchema);

/** "In" of the journal (UC 4.7 bước 7): every line the filters keep. Each is a line of the audit log. */
export const printGeneralJournal = async (
  input: TGeneralJournalPrintInput,
): Promise<IGeneralJournalPrint> =>
  apiClient(`${GENERAL_JOURNAL_PATH}/prints`, generalJournalPrintSchema, {
    method: 'POST',
    body: JSON.stringify(Object.fromEntries(pickFilters({ ...input }))),
  });

/** "In" of the other tab (bước 10): the cancelled entries of a fiscal year. */
export const printCancelledEntries = async (
  input: ICancelledEntriesPrintInput,
): Promise<ICancelledEntriesPrint> =>
  apiClient(`${JOURNAL_ENTRIES_PATH}/cancelled-prints`, cancelledEntriesPrintSchema, {
    method: 'POST',
    body: JSON.stringify(input),
  });

/** "In phiếu kế toán" (UC 4.7 bước 9): the entry as its page in that version shows it. */
export const printJournalEntry = async ({
  id,
  version,
}: IJournalEntryPrintVariables): Promise<IJournalEntryPrint> =>
  apiClient(`${JOURNAL_ENTRIES_PATH}/${encodeURIComponent(id)}/prints`, journalEntryPrintSchema, {
    method: 'POST',
    body: JSON.stringify({ version }),
  });

/** The tab "Bút toán nháp và đã hủy" (UC 4.7 bước 10): the entries that are not on the books. */
export const getJournalEntryList = async (
  query: IJournalEntryListQuery,
): Promise<IPaginatedResponse<IJournalEntryListItem>> =>
  apiClient(`${JOURNAL_ENTRIES_PATH}${toQueryString({ ...query })}`, journalEntryListPageSchema);

/** "Lịch sử thay đổi" of one entry, newest first (FIN-21 QT-12). */
export const getJournalEntryHistory = async (id: string): Promise<IJournalHistoryEntry[]> =>
  apiClient(`${JOURNAL_ENTRIES_PATH}/${encodeURIComponent(id)}/history`, journalHistorySchema);

/** Whether MISA has to get partners of the period before the file (UC 4.7 bước 11). */
export const getMisaNewPartners = async (periodId: string): Promise<IMisaNewPartners> =>
  apiClient(
    `${MISA_EXPORTS_PATH}/new-partners${toQueryString({ periodId })}`,
    misaNewPartnersSchema,
  );

/** What an export of the period would find. Nothing is made, so asking twice is harmless. */
export const checkMisaExport = async (input: IMisaExportInput): Promise<IMisaExportCheck> =>
  apiClient(`${MISA_EXPORTS_PATH}/check`, misaExportCheckSchema, {
    method: 'POST',
    body: JSON.stringify(input),
  });

/** Makes one export and keeps its file (FIN-02 QT-89 g). The file is read with the function below. */
export const createMisaExport = async ({
  idempotencyKey,
  input,
}: ICreateMisaExportVariables): Promise<IMisaExport> =>
  apiClient(MISA_EXPORTS_PATH, misaExportSchema, {
    method: 'POST',
    headers: { [IDEMPOTENCY_KEY_HEADER]: idempotencyKey },
    body: JSON.stringify(input),
  });

/** "Các lần đã xuất sang MISA": the exports of the company, newest first (FIN-02 QT-89). */
export const getMisaExports = async (
  query: IMisaExportListQuery,
): Promise<IPaginatedResponse<IMisaExport>> =>
  apiClient(`${MISA_EXPORTS_PATH}${toQueryString({ ...query })}`, misaExportPageSchema);

/** The Excel file of an export. Reading it again later is a line of the audit log. */
export const downloadMisaExportFile = async (id: string): Promise<Blob> =>
  apiFileClient(`${MISA_EXPORTS_PATH}/${encodeURIComponent(id)}/file`);

/** Whether a tampering incident is open on the books of the working company (QT-31 f). */
export const getLedgerIntegrity = async (): Promise<ILedgerIntegrity> =>
  apiClient(LEDGER_INTEGRITY_PATH, ledgerIntegritySchema);
