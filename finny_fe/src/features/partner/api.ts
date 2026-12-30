import { PARTNER_SEARCH_MAX_LENGTH } from '@finny/shared';

import { uploadFileAs } from '@/features/stored-file';
import {
  apiClient,
  apiFileClient,
  composeHistoryQuery,
  emptyResponseSchema,
  withExpectedVersion,
} from '@/lib';

import {
  bankListSchema,
  createPartnerMergeSuggestionResultSchema,
  fileRecordsSchema,
  internalCompanyListSchema,
  partnerAliasListSchema,
  partnerAttachmentListSchema,
  partnerAttachmentSchema,
  partnerBankAccountListSchema,
  partnerCodeChangeListSchema,
  partnerCodeChangePreviewSchema,
  partnerCodeChangeSchema,
  partnerCodeChangeSummaryListSchema,
  partnerCodeCheckSchema,
  partnerCompanyBalanceListSchema,
  partnerCompanySettingListSchema,
  partnerCompanySettingSchema,
  partnerDuplicateSuggestionListSchema,
  partnerExportRowListSchema,
  partnerGroupPageSchema,
  partnerGroupSchema,
  partnerHistoryPageSchema,
  partnerImportPageSchema,
  partnerImportPendingRowPageSchema,
  partnerImportRowListSchema,
  partnerImportRowPageSchema,
  partnerImportSchema,
  partnerMergeListSchema,
  partnerMergeSnapshotSchema,
  partnerMergeSuggestionPageSchema,
  partnerMergeSuggestionSchema,
  partnerPageSchema,
  partnerProvenanceSchema,
  partnerRevealedNumbersSchema,
  partnerSchema,
  partnerSettingAccountListSchema,
  partnerUsageSchema,
  partnerWithSavedAliasSchema,
  pendingPartnerCodeChangeSchema,
  resolvedPartnerImportRowSchema,
  savedPartnerBankAccountSchema,
  savedPartnerSchema,
  uploadedPartnerFileSchema,
} from './schemas';

import type {
  IAddPartnerAliasInput,
  IApprovePartnerCodeChangeInput,
  IBank,
  ICodedRef,
  IConfirmPartnerMergeInput,
  ICreatePartnerCodeChangeInput,
  ICreatePartnerGroupInput,
  ICreatePartnerImportInput,
  ICreatePartnerInput,
  ICreatePartnerMergeSuggestionInput,
  ICreatePartnerMergeSuggestionResult,
  IFileRecords,
  IFindPartnerDuplicatesInput,
  IPartner,
  IPartnerAlias,
  IPartnerAttachment,
  IPartnerBankAccount,
  IPartnerCodeChange,
  IPartnerCodeChangePreview,
  IPartnerCodeChangeSummary,
  IPartnerCodeCheck,
  IPartnerCompanyBalance,
  IPartnerCompanySetting,
  IPartnerDuplicateSuggestion,
  IPartnerExportRow,
  IPartnerGroup,
  IPartnerGroupListQuery,
  IPartnerHistoryEntry,
  IPartnerImport,
  IPartnerImportAccountNoteQuery,
  IPartnerImportAssignedCodeQuery,
  IPartnerImportListQuery,
  IPartnerImportPendingRow,
  IPartnerImportPendingRowQuery,
  IPartnerImportRow,
  IPartnerImportRowQuery,
  IPartnerListItem,
  IPartnerListQuery,
  IPartnerMerge,
  IPartnerMergeSnapshot,
  IPartnerMergeSuggestion,
  IPartnerMergeSuggestionListQuery,
  IPartnerMergeSuggestionSummary,
  IPartnerProvenance,
  IPartnerRevealedNumbers,
  IPartnerUsage,
  IPartnerWithSavedAlias,
  IRejectPartnerCodeChangeInput,
  IRejectPartnerMergeSuggestionInput,
  IRemovePartnerAliasInput,
  IRemovePartnerOldCodeInput,
  IResolvedPartnerImportRow,
  ISavedPartner,
  ISavedPartnerBankAccount,
  IUpdatePartnerGroupInput,
  IUpdatePartnerInput,
  IUploadedPartnerFile,
  TPartnerExportQuery,
  TResolvePartnerImportRowInput,
} from '@finny/shared';

import type { IHistoryPage, IHistoryRange, IPaginatedResponse } from '@/lib';

import type {
  IAttachPartnerFileVariables,
  ICreatePartnerBankAccountVariables,
  IPartnerAttachmentRef,
  IPartnerBankAccountRef,
  IPartnerMergeRef,
  IUpdatePartnerAttachmentVariables,
  IUpdatePartnerBankAccountVariables,
  IUpdatePartnerCompanySettingVariables,
  IUpdateVariables,
  TPartnerGroupFilter,
  TPartnerGroupVersion,
} from './types';

/** The most groups the backend gives on one page. */
const PARTNER_GROUPS_PER_READ = 100;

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
): Promise<IPaginatedResponse<IPartnerListItem>> =>
  apiClient(`/partners${toQueryString({ ...filter })}`, partnerPageSchema);

/**
 * QT-36: "Xuất ra Excel", the partners under the filters of the list, "Ngày tạo" included. Each
 * call is a line of the audit log, so it is sent on a click; the page writes the MISA file.
 */
export const exportPartners = async (filter: TPartnerExportQuery): Promise<IPartnerExportRow[]> =>
  apiClient(`/partners/export${toQueryString({ ...filter })}`, partnerExportRowListSchema, {
    method: 'POST',
  });

export const getPartnerById = async (id: string): Promise<IPartner> =>
  apiClient(`/partners/${encodeURIComponent(id)}`, partnerSchema);

/** QT-11.1: what the partner has open at each company, as the user may see it. */
export const getPartnerBalances = async (id: string): Promise<IPartnerCompanyBalance[]> =>
  apiClient(`/partners/${encodeURIComponent(id)}/balances`, partnerCompanyBalanceListSchema);

/**
 * "Lưu" on the "Thêm đối tác" form: `notDuplicateOfIds` names the suggestions the user answered
 * "Không phải, thêm đối tác mới" to (QT-22 e, f).
 */
/** The partner, and the merge suggestions its save made, for the message after it (QT-22 f). */
export const createPartner = async (input: ICreatePartnerInput): Promise<ISavedPartner> =>
  apiClient('/partners', savedPartnerSchema, { method: 'POST', body: JSON.stringify(input) });

/**
 * "Có phải là …?" (QT-21): the partners the form's partner may be, strongest first, at most
 * `PARTNER_DUPLICATE_SUGGESTIONS_MAX`. A read sent as POST, so ID numbers stay out of the address.
 */
export const findPartnerDuplicates = async (
  input: IFindPartnerDuplicatesInput,
): Promise<IPartnerDuplicateSuggestion[]> =>
  apiClient('/partners/duplicate-suggestions', partnerDuplicateSuggestionListSchema, {
    method: 'POST',
    body: JSON.stringify(input),
  });

/** Whether a partner carries `code`, or carried it before a code change (QT-01). */
export const checkPartnerCode = async (code: string): Promise<IPartnerCodeCheck> =>
  apiClient(`/partners/code-check${toQueryString({ code })}`, partnerCodeCheckSchema);

/** A field left out keeps its value; `groupIds` replaces the groups. The code never changes here. */
export const updatePartner = async ({
  id,
  input,
}: IUpdateVariables<IUpdatePartnerInput>): Promise<ISavedPartner> =>
  apiClient(`/partners/${encodeURIComponent(id)}`, savedPartnerSchema, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });

/** The partner a save answered, without what the save made: what the detail page keeps. */
export const partnerOfSave = (saved: ISavedPartner | IPartnerWithSavedAlias): IPartner =>
  partnerSchema.parse(saved);

/**
 * Adds a name the partner is known by, and answers with the partner and the name. A name it already
 * carries, as its name or an alias, changes nothing: `savedAlias` is then `null`.
 */
export const addPartnerAlias = async ({
  id,
  input,
}: IUpdateVariables<IAddPartnerAliasInput>): Promise<IPartnerWithSavedAlias> =>
  apiClient(`/partners/${encodeURIComponent(id)}/aliases`, partnerWithSavedAliasSchema, {
    method: 'POST',
    body: JSON.stringify(input),
  });

/** QT-18: removes an alias, by the name the partner lists; answers with the partner. */
export const removePartnerAlias = async ({
  id,
  input,
}: IUpdateVariables<IRemovePartnerAliasInput>): Promise<IPartner> =>
  apiClient(`/partners/${encodeURIComponent(id)}/aliases/remove`, partnerSchema, {
    method: 'POST',
    body: JSON.stringify(input),
  });

/** UC 4.3 step 7: takes the code of an Excel row off the partner, and answers with the partner. */
export const removePartnerOldCode = async ({
  id,
  input,
}: IUpdateVariables<IRemovePartnerOldCodeInput>): Promise<IPartner> =>
  apiClient(`/partners/${encodeURIComponent(id)}/old-codes/remove`, partnerSchema, {
    method: 'POST',
    body: JSON.stringify(input),
  });

/**
 * UC 4.8 "Xóa": `PARTNER_HAS_ENTRIES`, `PARTNER_IS_PROJECT_CUSTOMER` or
 * `PARTNER_IN_CONFIRMED_MERGE` for a partner that can only be stopped. The partner, its accounts,
 * its settings at each company and its aliases are gone; its code stays taken.
 */
export const deletePartner = async (id: string): Promise<void> =>
  apiClient(`/partners/${encodeURIComponent(id)}`, emptyResponseSchema, { method: 'DELETE' });

/**
 * QT-34 b: "Hiện" on the partner page, for the Update cell. Each call is a line of the audit log,
 * so it is sent on a click, never to fill a page.
 */
export const revealPartnerNumbers = async (id: string): Promise<IPartnerRevealedNumbers> =>
  apiClient(`/partners/${encodeURIComponent(id)}/reveal`, partnerRevealedNumbersSchema, {
    method: 'POST',
  });

/** "Tên gọi khác" (UC 4.3 step 5): the names a search finds the partner by, newest first. */
export const getPartnerAliases = async (id: string): Promise<IPartnerAlias[]> =>
  apiClient(`/partners/${encodeURIComponent(id)}/aliases`, partnerAliasListSchema);

/** UC 4.3 step 1: the import that added the partner, and the codes it is still found by. */
export const getPartnerProvenance = async (id: string): Promise<IPartnerProvenance> =>
  apiClient(`/partners/${encodeURIComponent(id)}/provenance`, partnerProvenanceSchema);

/** Whether "Sửa đối tác" takes a reason for some changes (UC 4.2 S3a). */
export const getPartnerUsage = async (id: string): Promise<IPartnerUsage> =>
  apiClient(`/partners/${encodeURIComponent(id)}/usage`, partnerUsageSchema);

/** "Yêu cầu đổi mã" (UC 4.3 step 1): every request to change the partner's code, newest first. */
export const getPartnerCodeChanges = async (id: string): Promise<IPartnerCodeChangeSummary[]> =>
  apiClient(`/partners/${encodeURIComponent(id)}/code-changes`, partnerCodeChangeSummaryListSchema);

/** "Lịch sử gộp" (UC 4.3 step 6): the merges the partner took part in, newest first. */
export const getPartnerMerges = async (id: string): Promise<IPartnerMerge[]> =>
  apiClient(`/partners/${encodeURIComponent(id)}/merges`, partnerMergeListSchema);

/** "Xem bản chụp" of a merge: the partner merged as it was, and the vouchers that moved. */
export const getPartnerMergeSnapshot = async ({
  partnerId,
  mergeId,
}: IPartnerMergeRef): Promise<IPartnerMergeSnapshot> =>
  apiClient(
    `/partners/${encodeURIComponent(partnerId)}/merges/${encodeURIComponent(mergeId)}/snapshot`,
    partnerMergeSnapshotSchema,
  );

/** "Lịch sử thay đổi" (UC 4.3 step 3). */
export const getPartnerHistory = async (
  id: string,
  range: IHistoryRange,
  page: IHistoryPage,
): Promise<IPaginatedResponse<IPartnerHistoryEntry>> =>
  apiClient(
    `/partners/${encodeURIComponent(id)}/history?${composeHistoryQuery(range, page)}`,
    partnerHistoryPageSchema,
  );

/**
 * Every group, by code: "Nhóm đối tác" lists them all and a select offers them all, while the
 * backend answers by pages.
 */
export const getPartnerGroups = async (filter: TPartnerGroupFilter): Promise<IPartnerGroup[]> => {
  const readPage = async (page: number): Promise<IPaginatedResponse<IPartnerGroup>> => {
    const query: IPartnerGroupListQuery = { ...filter, page, limit: PARTNER_GROUPS_PER_READ };
    return apiClient(`/partner-groups${toQueryString({ ...query })}`, partnerGroupPageSchema);
  };
  const first = await readPage(1);
  const rest = await Promise.all(
    Array.from({ length: Math.max(0, first.meta.totalPages - 1) }, async (_, index) =>
      readPage(index + 2),
    ),
  );
  return [first, ...rest].flatMap(({ items }) => items);
};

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

/** Goes for good, and only without partners (QT-35 b). */
export const deletePartnerGroup = async ({ id, updatedAt }: TPartnerGroupVersion): Promise<void> =>
  apiClient(
    withExpectedVersion(`/partner-groups/${encodeURIComponent(id)}`, updatedAt),
    emptyResponseSchema,
    { method: 'DELETE' },
  );

/** The bank catalogue, in the order of the short names. */
/** The companies a partner can be marked as ("Pháp nhân tương ứng"): the active ones, by code. */
export const getInternalCompanies = async (): Promise<ICodedRef[]> =>
  apiClient('/internal-companies', internalCompanyListSchema);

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
}: ICreatePartnerBankAccountVariables): Promise<ISavedPartnerBankAccount> =>
  apiClient(bankAccountsPath(partnerId), savedPartnerBankAccountSchema, {
    method: 'POST',
    body: JSON.stringify(input),
  });

export const updatePartnerBankAccount = async ({
  input,
  ...account
}: IUpdatePartnerBankAccountVariables): Promise<ISavedPartnerBankAccount> =>
  apiClient(bankAccountPath(account), savedPartnerBankAccountSchema, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });

export const deletePartnerBankAccount = async (account: IPartnerBankAccountRef): Promise<void> =>
  apiClient(bankAccountPath(account), emptyResponseSchema, { method: 'DELETE' });

const companySettingsPath = (partnerId: string): string =>
  `/partners/${encodeURIComponent(partnerId)}/company-settings`;

/** "Thiết lập theo pháp nhân": a row per company where the user may see the directory. */
export const getPartnerCompanySettings = async (
  partnerId: string,
): Promise<IPartnerCompanySetting[]> =>
  apiClient(companySettingsPath(partnerId), partnerCompanySettingListSchema);

/** UC 4.7: the accounts in use at the company, for whoever may save its row. */
export const getPartnerSettingAccounts = async (
  partnerId: string,
  companyId: string,
): Promise<ICodedRef[]> =>
  apiClient(
    `${companySettingsPath(partnerId)}/${encodeURIComponent(companyId)}/accounts`,
    partnerSettingAccountListSchema,
  );

/** UC 4.7 "Lưu": a field left empty takes the default; every field empty, all of them. */
export const updatePartnerCompanySetting = async ({
  partnerId,
  companyId,
  input,
}: IUpdatePartnerCompanySettingVariables): Promise<IPartnerCompanySetting> =>
  apiClient(
    `${companySettingsPath(partnerId)}/${encodeURIComponent(companyId)}`,
    partnerCompanySettingSchema,
    { method: 'PUT', body: JSON.stringify(input) },
  );

const attachmentsPath = (partnerId: string): string =>
  `/partners/${encodeURIComponent(partnerId)}/attachments`;

const attachmentPath = ({ partnerId, attachmentId }: IPartnerAttachmentRef): string =>
  `${attachmentsPath(partnerId)}/${encodeURIComponent(attachmentId)}`;

/** "Tệp đính kèm" (FIN-21 UC-06), in the order the files were attached. */
export const getPartnerAttachments = async (partnerId: string): Promise<IPartnerAttachment[]> =>
  apiClient(attachmentsPath(partnerId), partnerAttachmentListSchema);

/**
 * Keeps a file for a partner, any kind up to 20 MB, not attached to it yet. `duplicateOf`: a file of
 * the same content a voucher or a partner took already (FIN-21 UC-05 A2).
 */
export const uploadPartnerFile = async (file: File): Promise<IUploadedPartnerFile> =>
  uploadFileAs('/partners/attachments/upload', uploadedPartnerFileSchema, file);

export const attachPartnerFile = async ({
  partnerId,
  input,
}: IAttachPartnerFileVariables): Promise<IPartnerAttachment> =>
  apiClient(attachmentsPath(partnerId), partnerAttachmentSchema, {
    method: 'POST',
    body: JSON.stringify(input),
  });

export const updatePartnerAttachment = async ({
  input,
  ...attachment
}: IUpdatePartnerAttachmentVariables): Promise<IPartnerAttachment> =>
  apiClient(attachmentPath(attachment), partnerAttachmentSchema, {
    method: 'PUT',
    body: JSON.stringify(input),
  });

/** "Gỡ": off this partner, the file stays in the store (FIN-21 UC-07). */
export const removePartnerAttachment = async (attachment: IPartnerAttachmentRef): Promise<void> =>
  apiClient(attachmentPath(attachment), emptyResponseSchema, { method: 'DELETE' });

/** The file itself: a PDF or a photo comes as one, any other kind only to be saved. */
export const getPartnerAttachmentFile = async (attachment: IPartnerAttachmentRef): Promise<Blob> =>
  apiFileClient(`${attachmentPath(attachment)}/file`);

/** The records that hold the file (FIN-21 UC-06 step 4). */
export const getPartnerAttachmentRecords = async (
  attachment: IPartnerAttachmentRef,
): Promise<IFileRecords> => apiClient(`${attachmentPath(attachment)}/records`, fileRecordsSchema);

const importPath = (id: string): string => `/partner-imports/${encodeURIComponent(id)}`;

/**
 * Saves the rows of a file as an import and answers at once, before they are checked: the import
 * is then waiting or running. Read it again until it is completed or failed.
 */
export const createPartnerImport = async (
  input: ICreatePartnerImportInput,
): Promise<IPartnerImport> =>
  apiClient('/partner-imports', partnerImportSchema, {
    method: 'POST',
    body: JSON.stringify(input),
  });

/** Imports, newest first: files and sync runs. */
export const getPartnerImports = async (
  filter: IPartnerImportListQuery,
): Promise<IPaginatedResponse<IPartnerImport>> =>
  apiClient(`/partner-imports${toQueryString({ ...filter })}`, partnerImportPageSchema);

export const getPartnerImportById = async (id: string): Promise<IPartnerImport> =>
  apiClient(importPath(id), partnerImportSchema);

/** The rows of an import that it did not write (Error, Skipped, Pending), by row number. */
export const getPartnerImportRows = async (
  id: string,
  filter: IPartnerImportRowQuery,
): Promise<IPaginatedResponse<IPartnerImportRow>> =>
  apiClient(`${importPath(id)}/rows${toQueryString({ ...filter })}`, partnerImportRowPageSchema);

/** The rows of an import whose partner was given a code: "Dòng được tự cấp mã". */
export const getPartnerImportAssignedCodes = async (
  id: string,
  filter: IPartnerImportAssignedCodeQuery,
): Promise<IPaginatedResponse<IPartnerImportRow>> =>
  apiClient(
    `${importPath(id)}/assigned-codes${toQueryString({ ...filter })}`,
    partnerImportRowPageSchema,
  );

/** The rows imported without their bank account: "Dòng chưa thêm được tài khoản ngân hàng". */
export const getPartnerImportAccountNotes = async (
  id: string,
  filter: IPartnerImportAccountNoteQuery,
): Promise<IPaginatedResponse<IPartnerImportRow>> =>
  apiClient(
    `${importPath(id)}/account-notes${toQueryString({ ...filter })}`,
    partnerImportRowPageSchema,
  );

/**
 * Every row of the error file, by row number: the rows in error, and the rows a failed import
 * never reached. Not paged: an import has at most `PARTNER_IMPORT_MAX_ROWS` rows.
 */
export const getPartnerImportErrorRows = async (id: string): Promise<IPartnerImportRow[]> =>
  apiClient(`${importPath(id)}/error-rows`, partnerImportRowListSchema);

/** The "Dòng chờ chọn" tab: rows of every import that wait for a choice, newest import first. */
export const getPartnerImportPendingRows = async (
  filter: IPartnerImportPendingRowQuery,
): Promise<IPaginatedResponse<IPartnerImportPendingRow>> =>
  apiClient(
    `/partner-import-rows/pending${toQueryString({ ...filter })}`,
    partnerImportPendingRowPageSchema,
  );

/** One of the three buttons of a row waiting for a choice; answers with the row decided. */
export const resolvePartnerImportRow = async ({
  id,
  input,
}: IUpdateVariables<TResolvePartnerImportRowInput>): Promise<IResolvedPartnerImportRow> =>
  apiClient(
    `/partner-import-rows/${encodeURIComponent(id)}/resolve`,
    resolvedPartnerImportRowSchema,
    { method: 'POST', body: JSON.stringify(input) },
  );

const codeChangePath = (id: string): string => `/partner-code-changes/${encodeURIComponent(id)}`;

/** Sends a code change request (UC 4.10 step 3); answers with the request, waiting. */
export const createPartnerCodeChange = async ({
  id,
  input,
}: IUpdateVariables<ICreatePartnerCodeChangeInput>): Promise<IPartnerCodeChange> =>
  apiClient(`/partners/${encodeURIComponent(id)}/code-changes`, partnerCodeChangeSchema, {
    method: 'POST',
    body: JSON.stringify(input),
  });

/** The partner's request waiting for approval, or `null` when it has none (UC 4.10 3c). */
export const getPendingPartnerCodeChange = async (
  partnerId: string,
): Promise<IPartnerCodeChange | null> =>
  apiClient(
    `/partners/${encodeURIComponent(partnerId)}/code-changes/pending`,
    pendingPartnerCodeChangeSchema,
  );

/** A request by its id: the request page, which the link in the Lark message opens. */
export const getPartnerCodeChangeById = async (id: string): Promise<IPartnerCodeChange> =>
  apiClient(codeChangePath(id), partnerCodeChangeSchema);

/** The steps a request of the caller would go through at their working company. */
export const getPartnerCodeChangePreview = async (): Promise<IPartnerCodeChangePreview> =>
  apiClient('/partner-code-changes/preview', partnerCodeChangePreviewSchema);

/** "Đề nghị chờ tôi duyệt": the requests whose waiting step the caller decides, oldest first. */
export const getPartnerCodeChangesWaitingForMe = async (): Promise<IPartnerCodeChange[]> =>
  apiClient('/partner-code-changes/waiting-for-me', partnerCodeChangeListSchema);

/** Approves the step named in `input`; answers with the request as it stands after. */
export const approvePartnerCodeChange = async ({
  id,
  input,
}: IUpdateVariables<IApprovePartnerCodeChangeInput>): Promise<IPartnerCodeChange> =>
  apiClient(`${codeChangePath(id)}/approve`, partnerCodeChangeSchema, {
    method: 'POST',
    body: JSON.stringify(input),
  });

/** Rejects the step named in `input`, with the reason; the request closes. */
export const rejectPartnerCodeChange = async ({
  id,
  input,
}: IUpdateVariables<IRejectPartnerCodeChangeInput>): Promise<IPartnerCodeChange> =>
  apiClient(`${codeChangePath(id)}/reject`, partnerCodeChangeSchema, {
    method: 'POST',
    body: JSON.stringify(input),
  });

/** The submitter takes the request back (UC 4.10 3d); the code stays. */
export const withdrawPartnerCodeChange = async (id: string): Promise<IPartnerCodeChange> =>
  apiClient(`${codeChangePath(id)}/withdraw`, partnerCodeChangeSchema, { method: 'POST' });

const mergeSuggestionPath = (id: string): string =>
  `/partner-merge-suggestions/${encodeURIComponent(id)}`;

/** "Đề xuất gộp"; `status` left out lists them all. */
export const getPartnerMergeSuggestions = async (
  filter: IPartnerMergeSuggestionListQuery,
): Promise<IPaginatedResponse<IPartnerMergeSuggestionSummary>> =>
  apiClient(
    `/partner-merge-suggestions${toQueryString({ ...filter })}`,
    partnerMergeSuggestionPageSchema,
  );

/** The compare page of a suggestion. */
export const getPartnerMergeSuggestionById = async (id: string): Promise<IPartnerMergeSuggestion> =>
  apiClient(mergeSuggestionPath(id), partnerMergeSuggestionSchema);

/** "Đề xuất gộp" on a partner's page; a pair already waiting comes back as it is (UC 4.9 1d). */
export const createPartnerMergeSuggestion = async (
  input: ICreatePartnerMergeSuggestionInput,
): Promise<ICreatePartnerMergeSuggestionResult> =>
  apiClient('/partner-merge-suggestions', createPartnerMergeSuggestionResultSchema, {
    method: 'POST',
    body: JSON.stringify(input),
  });

/** "Xác nhận gộp": the other partner of the pair is merged into `keepPartnerId`. */
export const confirmPartnerMerge = async ({
  id,
  input,
}: IUpdateVariables<IConfirmPartnerMergeInput>): Promise<IPartnerMergeSuggestion> =>
  apiClient(`${mergeSuggestionPath(id)}/confirm`, partnerMergeSuggestionSchema, {
    method: 'POST',
    body: JSON.stringify(input),
  });

/** "Không phải một đối tượng", with the reason: the pair is remembered (QT-23 d). */
export const rejectPartnerMergeSuggestion = async ({
  id,
  input,
}: IUpdateVariables<IRejectPartnerMergeSuggestionInput>): Promise<IPartnerMergeSuggestion> =>
  apiClient(`${mergeSuggestionPath(id)}/reject`, partnerMergeSuggestionSchema, {
    method: 'POST',
    body: JSON.stringify(input),
  });
