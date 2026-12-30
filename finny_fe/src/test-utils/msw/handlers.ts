import {
  DISCREPANCY_ATTACHMENT_MAX_COUNT,
  EApiErrorCode,
  EBooksVersion,
  EDiscrepancyStatus,
  EPartnerImportRowResult,
  EPartnerImportStatus,
  ERunDiscrepancyList,
} from '@finny/shared';
import { http, HttpResponse } from 'msw';

import {
  bulkAssignCashFlowResultFixture,
  cashFlowLineDetailFixture,
  cashFlowLinePageFixture,
  splitCashFlowLinesFixture,
  updatedCashFlowLineFixture,
} from './cash-flow-fixtures';
import {
  composeCancelledEntryImport,
  composeEntryImportEntryPage,
  composeEntryImportIssuePage,
  composeEntryImportReview,
  composePostedEntryImport,
  entryImportCheckRefFixture,
  entryImportDetailFixtures,
  entryImportErrorFileFixture,
  entryImportFileFixture,
  entryImportPageFixture,
  entryImportTemplateFixture,
  madeEntryImportFixture,
} from './entry-import-fixtures';
import {
  bankFixture,
  companyCreateOptionsFixture,
  companyDetailFixture,
  companyEditOptionsFixture,
  companyListActionsFixture,
  companyPageFixture,
  createdUserFixture,
  departmentFormOptionsFixture,
  departmentHistoryFixture,
  departmentTreeFixture,
  hoanLongFixture,
  internalCompanyFixture,
  myProfileFixture,
  partnerBankAccountFixture,
  partnerCodeChangeApprovedFixture,
  partnerCodeChangeFixture,
  partnerCodeChangeFixtures,
  partnerCodeChangePreviewFixture,
  partnerCodeChangeRejectedFixture,
  partnerCodeChangeWithdrawnFixture,
  partnerCompanySettingFixture,
  partnerDuplicateSuggestionFixtures,
  partnerExportRowFixture,
  partnerFixture,
  partnerGroupFixture,
  partnerGroupPageFixture,
  partnerImportAssignedCodePageFixture,
  partnerImportErrorRowFixture,
  partnerImportFixture,
  partnerImportPageFixture,
  partnerImportPendingRowFixture,
  partnerImportPendingRowPageFixture,
  partnerImportRowPageFixture,
  partnerPageFixture,
  partnerRevealedNumbersFixture,
  sessionUserFixture,
  temporaryPasswordIssueFixture,
  userDetailFixture,
  userFiltersFixture,
  userLockResultFixture,
  userPageFixture,
} from './fixtures';
import { composeHistoryPage, roleHistoryFixture, userHistoryFixture } from './history-fixtures';
import {
  amendedJournalEntryFixture,
  cancelledJournalEntryDetailFixture,
  journalAmendCheckFixture,
  journalEntryAttachmentsFixture,
  journalEntryNoAttachmentsFixture,
  journalRevisionDetailFixture,
  journalRevisionsFixture,
  reversedJournalEntryFixture,
  updatedContractAttachmentFixture,
} from './journal-amend-fixtures';
import {
  cancelledEntriesPrintFixture,
  generalJournalPageFixture,
  generalJournalPrintFixture,
  journalEntryListPageFixture,
  journalEntryPrintFixture,
  journalHistoryFixture,
  ledgerIntegrityFixture,
  MISA_EXPORT_FILE_TYPE,
  misaExportCheckFixture,
  misaExportFileFixture,
  misaExportFixture,
  misaExportPageFixture,
  misaNewPartnersFixture,
} from './journal-book-fixtures';
import {
  accountingLookupsFixture,
  accountingOverviewFixture,
  bookFilterLookupsFixture,
  bookRateFixture,
  employeeLookupFixture,
  journalEntryCopyFixture,
  journalEntryDetailFixture,
  journalEntryPreviewFixture,
  nextDocumentNumberFixture,
  postedJournalEntryResultFixture,
  postingSuggestionsFixture,
  savedJournalEntryFixture,
  uploadedJournalFileFixture,
} from './journal-fixtures';
import {
  composeFileHeader,
  findAccountLedgerFixture,
  findLedgerAccountCode,
  findPartyBalancesFixture,
  findTrialBalanceFixture,
  isTooWideLedgerQuery,
  ledgerExportFileNameFixture,
  makeAccountLedgerPrint,
  makePartyBalancesPrint,
  makeTrialBalancePrint,
  partyBalancesExportFileNameFixture,
  trialBalanceExportFileNameFixture,
} from './ledger-fixtures';
import {
  editedMisaEntryDetailFixture,
  misaClosingResultFixture,
  misaEntryDetailFixture,
  misaEntryTakenFixture,
  misaGeneralJournalPageFixture,
  misaOpenEntriesFixture,
} from './misa-version-fixtures';
import {
  partnerAttachmentFixtures,
  partnerMergeSnapshotFixture,
  uploadedPartnerFileFixture,
} from './partner-detail-fixtures';
import {
  partnerMergeSuggestionFixture,
  partnerMergeSuggestionFixtures,
  partnerMergeSuggestionPageFixture,
  toMergedSuggestion,
  toRejectedSuggestion,
} from './partner-merge-fixtures';
import { settingAccountFixtures } from './partner-ui-fixtures';
import {
  composePayrollImportEntryPage,
  payrollImportDetailFixtures,
  payrollImportErrorRowsFixture,
  payrollImportFileFixture,
  payrollImportFixture,
  payrollImportPageFixture,
  payrollImportTemplateFixture,
  toCancelledPayrollImport,
  toPayrollImport,
  toPostedPayrollImport,
} from './payroll-import-fixtures';
import {
  EVIDENCE_FILE_TEXT,
  findDiscrepancyFixture,
  findReconciliationRunDetailFixture,
  openDiscrepancyPageFixture,
  reconciliationRefusalFixtures,
  reconciliationRunPageFixture,
  runningRecalculationRunFixture,
} from './reconciliation-fixtures';
import {
  companyRolesFixture,
  composeRoleMatrixFixture,
  roleMatrixPageFixture,
  roleMatrixPreviewFixture,
} from './role-fixtures';

import type {
  ECompanyRole,
  IConfirmPartnerMergeInput,
  IEntryImportChoices,
  IEntryImportDetail,
  IPartnerMergeSuggestion,
  IPartyBalances,
  IPayrollImportDetail,
  IRejectPartnerMergeSuggestionInput,
  IResolveDiscrepancyInput,
} from '@finny/shared';
import type { DefaultBodyType, JsonBodyType } from 'msw';

const notFound = () => HttpResponse.json({ code: EApiErrorCode.NotFound }, { status: 404 });

/** Answers with what `decide` makes of the suggestion of the path, or 404 for an unknown id. */
const decideSuggestion = (
  id: string,
  decide: (suggestion: IPartnerMergeSuggestion) => IPartnerMergeSuggestion,
) => {
  const suggestion = partnerMergeSuggestionFixtures.find((each) => each.id === id);
  return suggestion ? HttpResponse.json(decide(suggestion)) : notFound();
};

const refuse = ({ status, body }: { status: number; body: { code: EApiErrorCode } }) =>
  HttpResponse.json(body, { status });

/** The run of the path with the lines it found, or with `list=CLOSED` the lines it closed. */
const reconciliationRun = (id: string, url: string) => {
  const list = new URL(url).searchParams.get('list');
  const isClosedList = list === ERunDiscrepancyList.Closed;
  const detail = findReconciliationRunDetailFixture(
    id,
    isClosedList ? ERunDiscrepancyList.Closed : ERunDiscrepancyList.Found,
  );
  return detail ? HttpResponse.json(detail) : notFound();
};

/** Marks the line of the path, unless it is unknown, already closed, or sent with a sixth file. */
const markDiscrepancy = (id: string, { storedFileIds }: IResolveDiscrepancyInput) => {
  const line = findDiscrepancyFixture(id);
  if (!line) return refuse(reconciliationRefusalFixtures.discrepancyNotFound);
  if (line.status === EDiscrepancyStatus.Resolved) {
    return refuse(reconciliationRefusalFixtures.discrepancyAlreadyResolved);
  }
  if (storedFileIds.length > DISCREPANCY_ATTACHMENT_MAX_COUNT) {
    return refuse(reconciliationRefusalFixtures.discrepancyAttachmentLimit);
  }
  return HttpResponse.json({ closedCount: 1 });
};

/** The bytes of an evidence file of the line of the path. */
const discrepancyAttachment = (id: string, attachmentId: string) => {
  const attachments = findDiscrepancyFixture(id)?.attachments ?? [];
  return attachments.some((attachment) => attachment.id === attachmentId)
    ? new HttpResponse(EVIDENCE_FILE_TEXT, { headers: { 'Content-Type': 'application/pdf' } })
    : notFound();
};

/** Answers with what `answer` makes of the payroll import of the path, or 404 for an unknown id. */
const answerPayrollImport = (
  id: string,
  answer: (detail: IPayrollImportDetail) => JsonBodyType,
) => {
  const detail = payrollImportDetailFixtures.find((each) => each.id === id);
  return detail
    ? HttpResponse.json(answer(detail))
    : HttpResponse.json({ code: EApiErrorCode.PayrollImportNotFound }, { status: 404 });
};

/** The same for an import of entries. */
const answerEntryImport = (id: string, answer: (detail: IEntryImportDetail) => JsonBodyType) => {
  const detail = entryImportDetailFixtures.find((each) => each.id === id);
  return detail
    ? HttpResponse.json(answer(detail))
    : HttpResponse.json({ code: EApiErrorCode.EntryImportNotFound }, { status: 404 });
};

const XLSX = {
  headers: {
    'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  },
};

/** A request the rules of the ledger refuse. */
const refuseLedger = (code: EApiErrorCode, mentions: string[] = []) =>
  HttpResponse.json({ code, mentions }, { status: 422 });

/** An Excel file under the name the server gives it. Its bytes only have to be there. */
const excelFile = (fileName: string) =>
  HttpResponse.arrayBuffer(new TextEncoder().encode('PK').buffer, {
    headers: {
      'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'content-disposition': composeFileHeader(fileName),
    },
  });

const readQuery = (request: Request): URLSearchParams => new URL(request.url).searchParams;

/** 5.3, its export and its print: `answer` for an account with balances by party, or a refusal. */
const answerPartyBalances = <TBody extends DefaultBodyType>(
  request: Request,
  answer: (balances: IPartyBalances) => HttpResponse<TBody>,
) => {
  const query = readQuery(request);
  const balances = findPartyBalancesFixture(query);
  if (balances) return answer(balances);
  const code = findLedgerAccountCode(query.get('accountId'));
  return refuseLedger(EApiErrorCode.AccountNotPartyTracked, code ? [code] : []);
};

const departmentFormOptions = () => HttpResponse.json(departmentFormOptionsFixture);
const department = () => HttpResponse.json(departmentTreeFixture.rows[0]);
const issueTemporaryPassword = () => HttpResponse.json(temporaryPasswordIssueFixture);
const lockUser = () => HttpResponse.json(userLockResultFixture);

/** Default happy-path handlers. Override per test with `server.use(...)`. */
export const handlers = [
  // FIN-21 UC 4.9 bước 4: nobody takes part in a request to the CEO unless a test says so.
  http.get('*/approvals/access', () => HttpResponse.json({ isVisible: false })),
  // The upload routes of FIN-02, FIN-21 and the reconciliation (FIN-13 model): the file kept, as
  // the store names it.
  ...['cash-sources', 'fiscal-years', 'approvals', 'balance-reconciliation'].map((module) =>
    http.post(`*/api/backend/${module}/attachments/upload`, () =>
      HttpResponse.json(
        { storedFileId: 'f-up', fileName: 'tep.pdf', byteSize: 3, duplicateOf: null },
        { status: 201 },
      ),
    ),
  ),
  http.post('*/api/backend/partners/attachments/upload', () =>
    HttpResponse.json(uploadedPartnerFileFixture, { status: 201 }),
  ),
  http.get('*/partners', () => HttpResponse.json(partnerPageFixture)),
  // Before `*/partners/:id`, which would take `code-check` for an id. Every code is free.
  http.get('*/partners/code-check', ({ request }) =>
    HttpResponse.json({
      code: new URL(request.url).searchParams.get('code'),
      isTaken: false,
    }),
  ),
  http.get('*/partners/:id', () => HttpResponse.json(partnerFixture)),
  http.post('*/partners', () => HttpResponse.json(partnerFixture, { status: 201 })),
  http.patch('*/partners/:id', () => HttpResponse.json(partnerFixture)),
  http.post('*/partners/export', () => HttpResponse.json([partnerExportRowFixture])),
  http.post('*/partners/duplicate-suggestions', () =>
    HttpResponse.json(partnerDuplicateSuggestionFixtures),
  ),
  http.post('*/partners/:id/aliases', async ({ request }) => {
    const { name } = (await request.json()) as { name: string };
    return HttpResponse.json({ ...partnerFixture, aliases: [name], savedAlias: name });
  }),
  http.post('*/partners/:id/aliases/remove', () => HttpResponse.json(partnerFixture)),
  http.post('*/partners/:id/old-codes/remove', () => HttpResponse.json(partnerFixture)),
  http.delete('*/partners/:id', () => new HttpResponse(null, { status: 204 })),
  http.post('*/partners/:id/reveal', () => HttpResponse.json(partnerRevealedNumbersFixture)),
  // QT-11.1: nothing is open anywhere unless a test says so.
  http.get('*/partners/:id/balances', () => HttpResponse.json([])),
  // The sections of the partner page (UC 4.3) hold nothing unless a test says so.
  http.get('*/partners/:id/aliases', () => HttpResponse.json([])),
  http.get('*/partners/:id/provenance', () =>
    HttpResponse.json({ importedFrom: null, oldCodes: [] }),
  ),
  // UC 4.2 S3a: no entry in the books names the partner unless a test says so.
  http.get('*/partners/:id/usage', () => HttpResponse.json({ hasPostedEntry: false })),
  http.get('*/partners/:id/code-changes', () => HttpResponse.json([])),
  http.get('*/partners/:id/attachments', () => HttpResponse.json([])),
  http.post('*/partners/:id/attachments', () =>
    HttpResponse.json(partnerAttachmentFixtures[0], { status: 201 }),
  ),
  http.put('*/partners/:id/attachments/:attachmentId', () =>
    HttpResponse.json(partnerAttachmentFixtures[0]),
  ),
  http.delete(
    '*/partners/:id/attachments/:attachmentId',
    () => new HttpResponse(null, { status: 204 }),
  ),
  http.get('*/partners/:id/merges', () => HttpResponse.json([])),
  http.get('*/partners/:id/merges/:mergeId/snapshot', () =>
    HttpResponse.json(partnerMergeSnapshotFixture),
  ),
  http.get('*/partners/:id/history', () => HttpResponse.json(composeHistoryPage([]))),
  http.get('*/partners/:id/company-settings', () =>
    HttpResponse.json([partnerCompanySettingFixture]),
  ),
  http.get('*/partners/:id/company-settings/:companyId/accounts', () =>
    HttpResponse.json(settingAccountFixtures),
  ),
  http.put('*/partners/:id/company-settings/:companyId', () =>
    HttpResponse.json(partnerCompanySettingFixture),
  ),
  http.get('*/partners/:id/bank-accounts', () => HttpResponse.json([partnerBankAccountFixture])),
  http.post('*/partners/:id/bank-accounts', () =>
    HttpResponse.json({ ...partnerBankAccountFixture, hasPostedEntry: false }, { status: 201 }),
  ),
  http.patch('*/partners/:id/bank-accounts/:accountId', () =>
    HttpResponse.json({ ...partnerBankAccountFixture, hasPostedEntry: false }),
  ),
  http.delete(
    '*/partners/:id/bank-accounts/:accountId',
    () => new HttpResponse(null, { status: 204 }),
  ),
  http.get('*/banks', () => HttpResponse.json([bankFixture])),
  http.get('*/internal-companies', () => HttpResponse.json([internalCompanyFixture])),
  http.get('*/partner-groups', () => HttpResponse.json(partnerGroupPageFixture)),
  http.post('*/partner-groups', () => HttpResponse.json(partnerGroupFixture, { status: 201 })),
  http.patch('*/partner-groups/:id', () => HttpResponse.json(partnerGroupFixture)),
  http.delete('*/partner-groups/:id', () => new HttpResponse(null, { status: 204 })),
  http.get('*/partner-imports', () => HttpResponse.json(partnerImportPageFixture)),
  // The rows are saved and wait for their turn: the counts are still 0.
  http.post('*/partner-imports', () =>
    HttpResponse.json(
      {
        ...partnerImportFixture,
        status: EPartnerImportStatus.Pending,
        importedCount: 0,
        errorCount: 0,
        skippedCount: 0,
        pendingCount: 0,
      },
      { status: 201 },
    ),
  ),
  http.get('*/partner-imports/:id', () => HttpResponse.json(partnerImportFixture)),
  http.get('*/partner-imports/:id/rows', () => HttpResponse.json(partnerImportRowPageFixture)),
  http.get('*/partner-imports/:id/assigned-codes', () =>
    HttpResponse.json(partnerImportAssignedCodePageFixture),
  ),
  // The example's rows leave out no bank account.
  http.get('*/partner-imports/:id/account-notes', () =>
    HttpResponse.json({ items: [], meta: { page: 1, limit: 100, total: 0, totalPages: 0 } }),
  ),
  http.get('*/partner-imports/:id/error-rows', () =>
    HttpResponse.json([partnerImportErrorRowFixture]),
  ),
  http.get('*/partner-import-rows/pending', () =>
    HttpResponse.json(partnerImportPendingRowPageFixture),
  ),
  // "Không phải, thêm đối tác mới" on row 5 of the example: the row creates DT00131.
  http.post('*/partner-import-rows/:id/resolve', () =>
    HttpResponse.json({
      ...partnerImportPendingRowFixture,
      result: EPartnerImportRowResult.Imported,
      reason: null,
      partner: { id: 'pt-131', code: 'DT00131', name: 'Cty Minh An' },
      savedAlias: null,
      savedOldCode: null,
      createdMergeSuggestions: [],
    }),
  ),
  http.post('*/partners/:id/code-changes', () =>
    HttpResponse.json(partnerCodeChangeFixture, { status: 201 }),
  ),
  // Most partners have no request waiting.
  http.get('*/partners/:id/code-changes/pending', () => HttpResponse.json(null)),
  // Before `*/partner-code-changes/:id`, which would take `preview` for an id.
  http.get('*/partner-code-changes/preview', () =>
    HttpResponse.json(partnerCodeChangePreviewFixture),
  ),
  // The account button asks on every page (FIN-01 UC 4.2): nothing waits by default.
  http.get('*/partner-code-changes/waiting-for-me', () => HttpResponse.json([])),
  http.get<{ id: string }>('*/partner-code-changes/:id', ({ params }) => {
    const change = partnerCodeChangeFixtures.find(({ id }) => id === params.id);
    return change ? HttpResponse.json(change) : notFound();
  }),
  // The commands answer with the request of the path, in the state each one leads to at last.
  http.post<{ id: string }>('*/partner-code-changes/:id/approve', ({ params }) =>
    HttpResponse.json({ ...partnerCodeChangeApprovedFixture, id: params.id }),
  ),
  http.post<{ id: string }>('*/partner-code-changes/:id/reject', ({ params }) =>
    HttpResponse.json({ ...partnerCodeChangeRejectedFixture, id: params.id }),
  ),
  http.post<{ id: string }>('*/partner-code-changes/:id/withdraw', ({ params }) =>
    HttpResponse.json({ ...partnerCodeChangeWithdrawnFixture, id: params.id }),
  ),
  http.get('*/partner-merge-suggestions', () =>
    HttpResponse.json(partnerMergeSuggestionPageFixture),
  ),
  http.post('*/partner-merge-suggestions', () =>
    HttpResponse.json(
      { suggestion: partnerMergeSuggestionFixture, isExisting: false },
      { status: 201 },
    ),
  ),
  http.get<{ id: string }>('*/partner-merge-suggestions/:id', ({ params }) =>
    decideSuggestion(params.id, (suggestion) => suggestion),
  ),
  http.post<{ id: string }, IConfirmPartnerMergeInput>(
    '*/partner-merge-suggestions/:id/confirm',
    async ({ params, request }) => {
      const { keepPartnerId, verificationNote } = await request.json();
      return decideSuggestion(params.id, (suggestion) =>
        toMergedSuggestion(suggestion, keepPartnerId, verificationNote ?? null),
      );
    },
  ),
  http.post<{ id: string }, IRejectPartnerMergeSuggestionInput>(
    '*/partner-merge-suggestions/:id/reject',
    async ({ params, request }) => {
      const { reason } = await request.json();
      return decideSuggestion(params.id, (suggestion) => toRejectedSuggestion(suggestion, reason));
    },
  ),
  http.get('*/api/backend/auth/me', () => HttpResponse.json(sessionUserFixture)),
  // A page asks only when the session lacks its cell, so the server refuses it as well.
  http.post('*/api/backend/access/screen-checks', () =>
    HttpResponse.json({ code: EApiErrorCode.PermissionDenied }, { status: 403 }),
  ),
  http.get('*/api/backend/auth/session', () => new HttpResponse(null, { status: 204 })),
  // The tab keeps the permissions of `/auth/me`; a test that changes them answers here.
  http.get('*/api/backend/auth/access', () => HttpResponse.json({}, { status: 404 })),
  http.get('*/api/backend/auth/companies', () => HttpResponse.json([hoanLongFixture])),
  http.get('*/api/backend/me/profile', () => HttpResponse.json(myProfileFixture)),
  http.patch('*/api/backend/me/profile', () => HttpResponse.json(myProfileFixture)),
  http.delete('*/api/backend/me/sessions/:id', () => new HttpResponse(null, { status: 204 })),
  http.get('*/api/backend/users', () => HttpResponse.json(userPageFixture)),
  // Before `*/users/:id`, which would take `filters` for an id.
  http.get('*/api/backend/users/filters', () => HttpResponse.json(userFiltersFixture)),
  http.get('*/api/backend/users/:id', () => HttpResponse.json(userDetailFixture)),
  http.get('*/api/backend/users/:id/company-roles', () => HttpResponse.json([companyRolesFixture])),
  http.get('*/api/backend/users/:id/history', () => HttpResponse.json(userHistoryFixture)),
  http.get('*/api/backend/roles/:role/history', () => HttpResponse.json(roleHistoryFixture)),
  http.get('*/api/backend/roles', () => HttpResponse.json(roleMatrixPageFixture)),
  http.get<{ role: ECompanyRole }>('*/api/backend/roles/:role/matrix', ({ params }) =>
    HttpResponse.json(composeRoleMatrixFixture(params.role)),
  ),
  http.post('*/api/backend/roles/:role/matrix/preview', () =>
    HttpResponse.json(roleMatrixPreviewFixture),
  ),
  http.post('*/api/backend/users', () => HttpResponse.json(createdUserFixture, { status: 201 })),
  http.patch('*/api/backend/users/:id', () => HttpResponse.json(userDetailFixture)),
  http.post('*/api/backend/users/:id/temporary-password', issueTemporaryPassword),
  http.post('*/api/backend/users/:id/unlock', issueTemporaryPassword),
  http.post('*/api/backend/users/:id/lock', lockUser),
  http.post('*/api/backend/users/:id/emergency-lock', lockUser),
  http.delete(
    '*/api/backend/users/:id/temporary-lock',
    () => new HttpResponse(null, { status: 204 }),
  ),
  http.get('*/api/backend/companies', () => HttpResponse.json(companyPageFixture)),
  // Before `*/companies/:id`, which would take `actions` and `form-options` for an id.
  http.get('*/api/backend/companies/actions', () => HttpResponse.json(companyListActionsFixture)),
  http.get('*/api/backend/companies/form-options', () =>
    HttpResponse.json(companyCreateOptionsFixture),
  ),
  http.get('*/api/backend/companies/:id', () => HttpResponse.json(companyDetailFixture)),
  http.get('*/api/backend/companies/:id/form-options', () =>
    HttpResponse.json(companyEditOptionsFixture),
  ),
  http.get('*/api/backend/companies/:id/deactivation-preview', () =>
    HttpResponse.json({ openSessionCount: 3, openPeriods: [] }),
  ),
  http.post('*/api/backend/companies', () =>
    HttpResponse.json(companyDetailFixture, { status: 201 }),
  ),
  http.patch('*/api/backend/companies/:id', () => HttpResponse.json(companyDetailFixture)),
  http.post('*/api/backend/companies/:id/deactivate', () =>
    HttpResponse.json(companyDetailFixture),
  ),
  // The account menu asks on every page (FIN-01 UC 4.2, 4.8): the user may be asked to decide
  // requests, and nothing waits by default.
  http.get('*/api/backend/me/approver-status', () =>
    HttpResponse.json({ showsPendingApprovals: true }),
  ),
  http.get('*/api/backend/payroll-requests/pending-for-me', () => HttpResponse.json([])),
  // "Hồ sơ của tôi" lists the requests of each record of the user: none by default.
  http.get('*/api/backend/me/payroll-requests', () => HttpResponse.json([])),
  http.get('*/api/backend/departments', () => HttpResponse.json(departmentTreeFixture)),
  // Before `*/departments/:id/...`.
  http.get('*/api/backend/departments/form-options', departmentFormOptions),
  http.get('*/api/backend/departments/:id/form-options', departmentFormOptions),
  http.get('*/api/backend/departments/:id/history', () =>
    HttpResponse.json(departmentHistoryFixture),
  ),
  http.post('*/api/backend/departments', () =>
    HttpResponse.json(departmentTreeFixture.rows[0], { status: 201 }),
  ),
  http.patch('*/api/backend/departments/:id', department),
  http.post('*/api/backend/departments/:id/deactivate', department),
  http.post(
    '*/api/backend/departments/:id/deactivate/checks',
    () => new HttpResponse(null, { status: 204 }),
  ),
  http.delete('*/api/backend/departments/:id', () => new HttpResponse(null, { status: 204 })),
  http.get('*/payroll-imports', () => HttpResponse.json(payrollImportPageFixture)),
  // Before `*/payroll-imports/:id`, which would take `template` for an id.
  http.get(
    '*/payroll-imports/template',
    () => new HttpResponse(payrollImportTemplateFixture, XLSX),
  ),
  // The file of 09/2026: 16 employees taken in, 2 left out.
  http.post('*/payroll-imports', () => HttpResponse.json(payrollImportFixture, { status: 201 })),
  http.get<{ id: string }>('*/payroll-imports/:id', ({ params }) =>
    answerPayrollImport(params.id, (detail) => detail),
  ),
  http.get<{ id: string }>('*/payroll-imports/:id/entries', ({ params }) =>
    answerPayrollImport(params.id, composePayrollImportEntryPage),
  ),
  http.get('*/payroll-imports/:id/file', () => new HttpResponse(payrollImportFileFixture, XLSX)),
  http.post('*/payroll-imports/:id/error-rows', () =>
    HttpResponse.json(payrollImportErrorRowsFixture),
  ),
  http.post<{ id: string }>('*/payroll-imports/:id/entries/:entryId/dismiss-mark', ({ params }) =>
    answerPayrollImport(params.id, toPayrollImport),
  ),
  // The commands answer with the import of the path, in the state each one leads to.
  http.post<{ id: string }>('*/payroll-imports/:id/post', ({ params }) =>
    answerPayrollImport(params.id, toPostedPayrollImport),
  ),
  http.delete('*/payroll-imports/:id', () => new HttpResponse(null, { status: 204 })),
  http.post<{ id: string }>('*/payroll-imports/:id/cancel', ({ params }) =>
    answerPayrollImport(params.id, toCancelledPayrollImport),
  ),
  http.get('*/entry-imports', () => HttpResponse.json(entryImportPageFixture)),
  // Before `*/entry-imports/:id`, which would take `template` for an id.
  http.get('*/entry-imports/template', () => new HttpResponse(entryImportTemplateFixture, XLSX)),
  // The file of 07/2025, first checked, then made into drafts.
  http.post('*/entry-imports/checks', () =>
    HttpResponse.json(entryImportCheckRefFixture, { status: 201 }),
  ),
  http.post<{ id: string }, IEntryImportChoices>(
    '*/entry-imports/checks/:id/review',
    async ({ request }) => HttpResponse.json(composeEntryImportReview(await request.json())),
  ),
  http.post('*/entry-imports/checks/:id/error-rows', () =>
    HttpResponse.json(entryImportErrorFileFixture),
  ),
  http.post('*/entry-imports', () => HttpResponse.json(madeEntryImportFixture, { status: 201 })),
  http.post('*/entry-imports/marks/:id/dismiss', () => new HttpResponse(null, { status: 204 })),
  http.get<{ id: string }>('*/entry-imports/:id', ({ params }) =>
    answerEntryImport(params.id, (detail) => detail),
  ),
  http.get<{ id: string }>('*/entry-imports/:id/entries', ({ params }) =>
    answerEntryImport(params.id, composeEntryImportEntryPage),
  ),
  http.get<{ id: string }>('*/entry-imports/:id/issues', ({ params }) =>
    answerEntryImport(params.id, composeEntryImportIssuePage),
  ),
  http.post<{ id: string }>('*/entry-imports/:id/post', ({ params }) =>
    answerEntryImport(params.id, composePostedEntryImport),
  ),
  http.post<{ id: string }>('*/entry-imports/:id/cancel', ({ params }) =>
    answerEntryImport(params.id, composeCancelledEntryImport),
  ),
  http.delete('*/entry-imports/:id', () => new HttpResponse(null, { status: 204 })),
  http.get('*/entry-imports/:id/file', () => new HttpResponse(entryImportFileFixture, XLSX)),
  http.get('*/entry-imports/:id/error-rows', () => HttpResponse.json(entryImportErrorFileFixture)),
  // The ledger and the balance tables (FIN-13 G5). Each answers by what the request asks for: see
  // `ledger-fixtures.ts` for the account, the days and the filters each variant takes.
  http.get<{ accountId: string }>('*/ledger/accounts/:accountId', ({ params, request }) => {
    const query = readQuery(request);
    if (isTooWideLedgerQuery(query)) return refuseLedger(EApiErrorCode.LedgerRangeTooWide);
    const ledger = findAccountLedgerFixture(params.accountId, query);
    return ledger ? HttpResponse.json(ledger) : notFound();
  }),
  http.post<{ accountId: string }>('*/ledger/accounts/:accountId/export', ({ params, request }) => {
    const ledger = findAccountLedgerFixture(params.accountId, readQuery(request));
    if (!ledger) return notFound();
    return ledger.lines.length > 0
      ? excelFile(ledgerExportFileNameFixture)
      : refuseLedger(EApiErrorCode.LedgerExportEmpty);
  }),
  http.post<{ accountId: string }>('*/ledger/accounts/:accountId/prints', ({ params, request }) => {
    const ledger = findAccountLedgerFixture(params.accountId, readQuery(request));
    return ledger ? HttpResponse.json(makeAccountLedgerPrint(ledger)) : notFound();
  }),
  http.get('*/ledger/trial-balance', ({ request }) =>
    HttpResponse.json(findTrialBalanceFixture(readQuery(request))),
  ),
  http.post('*/ledger/trial-balance/export', () => excelFile(trialBalanceExportFileNameFixture)),
  http.post('*/ledger/trial-balance/prints', ({ request }) =>
    HttpResponse.json(makeTrialBalancePrint(findTrialBalanceFixture(readQuery(request)))),
  ),
  http.get('*/ledger/party-balances', ({ request }) =>
    answerPartyBalances(request, (balances) => HttpResponse.json(balances)),
  ),
  http.post('*/ledger/party-balances/export', ({ request }) =>
    answerPartyBalances(request, () => excelFile(partyBalancesExportFileNameFixture)),
  ),
  http.post('*/ledger/party-balances/prints', ({ request }) =>
    answerPartyBalances(request, (balances) => HttpResponse.json(makePartyBalancesPrint(balances))),
  ),
  http.post('*/journal-entries', () =>
    HttpResponse.json(savedJournalEntryFixture, { status: 201 }),
  ),
  http.put('*/journal-entries/:id', () => HttpResponse.json(savedJournalEntryFixture)),
  http.delete('*/journal-entries/:id', () => new HttpResponse(null, { status: 204 })),
  http.post('*/journal-entries/:id/post', () => HttpResponse.json(postedJournalEntryResultFixture)),
  http.post('*/journal-entries/validate', () => HttpResponse.json(journalEntryPreviewFixture)),
  http.get('*/journal-entries/:id/copy-template', () => HttpResponse.json(journalEntryCopyFixture)),
  http.get('*/journal-entries/next-document-number', () =>
    HttpResponse.json(nextDocumentNumberFixture),
  ),
  http.get('*/journal-entries/posting-suggestions', () =>
    HttpResponse.json(postingSuggestionsFixture),
  ),
  http.get('*/journal-entries/book-rate', () => HttpResponse.json(bookRateFixture)),
  http.post('*/journal-entries/partner-terms', () => HttpResponse.json([])),
  http.get('*/journal-entries/:id/attachments/:attachmentId/file', () =>
    HttpResponse.arrayBuffer(new TextEncoder().encode('%PDF-1.7').buffer, {
      headers: { 'content-type': 'application/pdf' },
    }),
  ),
  // After the routes above: their last segment would be taken for an id.
  http.get('*/journal-entries/:id', () => HttpResponse.json(journalEntryDetailFixture)),
  http.get('*/accounting/overview', () => HttpResponse.json(accountingOverviewFixture)),
  http.get('*/accounting/lookups', () => HttpResponse.json(accountingLookupsFixture)),
  http.get('*/accounting/lookups/book-filters', () => HttpResponse.json(bookFilterLookupsFixture)),
  http.get('*/accounting/lookups/employees', ({ request }) => {
    const id = readQuery(request).get('id');
    return HttpResponse.json(
      employeeLookupFixture.filter((employee) => id === null || employee.id === id),
    );
  }),
  http.post('*/journal-entries/attachments/upload', () =>
    HttpResponse.json(uploadedJournalFileFixture, { status: 201 }),
  ),
  // FIN-13 UC 4.13, the morning after the run of 28/01/2027 found one line.
  http.get('*/balance-reconciliation/runs', () => HttpResponse.json(reconciliationRunPageFixture)),
  http.get<{ id: string }>('*/balance-reconciliation/runs/:id', ({ params, request }) =>
    reconciliationRun(params.id, request.url),
  ),
  http.get('*/balance-reconciliation/open-discrepancies', () =>
    HttpResponse.json(openDiscrepancyPageFixture),
  ),
  http.post<{ id: string }, IResolveDiscrepancyInput>(
    '*/balance-reconciliation/discrepancies/:id/resolve',
    async ({ params, request }) => markDiscrepancy(params.id, await request.json()),
  ),
  // Answers at once: the run is still running.
  http.post('*/balance-reconciliation/recalculate', () =>
    HttpResponse.json(runningRecalculationRunFixture, { status: 201 }),
  ),
  http.get<{ id: string; attachmentId: string }>(
    '*/balance-reconciliation/discrepancies/:id/attachments/:attachmentId',
    ({ params }) => discrepancyAttachment(params.id, params.attachmentId),
  ),
  // FIN-13 UC 4.7: the general journal, its other tab, the export to MISA and the incident notice.
  http.get('*/general-journal', ({ request }) => {
    const isMisa = new URL(request.url).searchParams.get('version') === EBooksVersion.Misa;
    return HttpResponse.json(isMisa ? misaGeneralJournalPageFixture : generalJournalPageFixture);
  }),
  http.post('*/general-journal/prints', () => HttpResponse.json(generalJournalPrintFixture)),
  http.get('*/journal-entries', () => HttpResponse.json(journalEntryListPageFixture)),
  http.post('*/journal-entries/cancelled-prints', () =>
    HttpResponse.json(cancelledEntriesPrintFixture),
  ),
  http.post('*/journal-entries/:id/prints', () => HttpResponse.json(journalEntryPrintFixture)),
  http.get('*/journal-entries/:id/history', () => HttpResponse.json(journalHistoryFixture)),
  http.get('*/misa-exports/new-partners', () => HttpResponse.json(misaNewPartnersFixture)),
  http.post('*/misa-exports/check', () => HttpResponse.json(misaExportCheckFixture)),
  http.post('*/misa-exports', () => HttpResponse.json(misaExportFixture, { status: 201 })),
  http.get('*/misa-exports', () => HttpResponse.json(misaExportPageFixture)),
  http.get(
    '*/misa-exports/:id/file',
    () =>
      new HttpResponse(misaExportFileFixture, {
        headers: { 'Content-Type': MISA_EXPORT_FILE_TYPE },
      }),
  ),
  http.get('*/ledger/integrity', () => HttpResponse.json(ledgerIntegrityFixture)),
  // FIN-13 UC 4.5: amending, cancelling, reversing BT-2027-00005, its history and its files.
  http.get('*/journal-entries/:id/amend-check', () => HttpResponse.json(journalAmendCheckFixture)),
  http.post('*/journal-entries/:id/amend', () => HttpResponse.json(amendedJournalEntryFixture)),
  http.post('*/journal-entries/:id/cancel', () =>
    HttpResponse.json(cancelledJournalEntryDetailFixture),
  ),
  http.post('*/journal-entries/:id/reversal', () =>
    HttpResponse.json(reversedJournalEntryFixture, { status: 201 }),
  ),
  http.get('*/journal-entries/:id/revisions', () => HttpResponse.json(journalRevisionsFixture)),
  http.get('*/journal-entries/:id/revisions/:revisionNo', () =>
    HttpResponse.json(journalRevisionDetailFixture),
  ),
  http.post('*/journal-entries/:id/attachments', () =>
    HttpResponse.json(journalEntryAttachmentsFixture),
  ),
  http.post('*/journal-entries/:id/attachments/:attachmentId/remove', () =>
    HttpResponse.json(journalEntryNoAttachmentsFixture),
  ),
  http.patch('*/journal-entries/:id/attachments/:attachmentId', () =>
    HttpResponse.json(updatedContractAttachmentFixture),
  ),
  // FIN-13 UC 4.18, UC 4.20: BT-2027-00001 in the MISA version of the books.
  http.get('*/journal-entries/:id/misa-version', () => HttpResponse.json(misaEntryDetailFixture)),
  http.put('*/journal-entries/:id/misa-version', () =>
    HttpResponse.json(editedMisaEntryDetailFixture),
  ),
  http.post('*/journal-entries/:id/misa-version/keep', () =>
    HttpResponse.json({ ...editedMisaEntryDetailFixture, version: 3, originalChanges: 1 }),
  ),
  http.post('*/journal-entries/:id/misa-version/take-original', () =>
    HttpResponse.json(misaEntryTakenFixture),
  ),
  http.get('*/journal-entries/:id/misa-version/history', () => HttpResponse.json([])),
  http.get('*/journal-entries/:id/misa-version/attachments/:attachmentId/file', () =>
    HttpResponse.arrayBuffer(new TextEncoder().encode('%PDF-1.7').buffer, {
      headers: { 'content-type': 'application/pdf' },
    }),
  ),
  // FIN-13 UC 4.19: closing the MISA version of January 2027.
  http.get('*/misa-closings/open-entries', () => HttpResponse.json(misaOpenEntriesFixture)),
  http.post('*/misa-closings', () => HttpResponse.json(misaClosingResultFixture)),
  // FIN-13 UC 4.14: "Dòng tiền" of January 2027 at Hoàn Long.
  http.get('*/cash-flow-lines', () => HttpResponse.json(cashFlowLinePageFixture)),
  http.post('*/cash-flow-lines/bulk-assign', () =>
    HttpResponse.json(bulkAssignCashFlowResultFixture),
  ),
  // FIN-02 Bảng 4.11a dòng 7: a sample transaction goes to no line of B03 unless a test says so.
  http.post('*/sample-entries/cash-flow-preview', () => HttpResponse.json([])),
  http.get('*/cash-flow-lines/:id', () => HttpResponse.json(cashFlowLineDetailFixture)),
  http.patch('*/cash-flow-lines/:id', () => HttpResponse.json(updatedCashFlowLineFixture)),
  http.post('*/cash-flow-lines/:id/split', () => HttpResponse.json(splitCashFlowLinesFixture)),
];
