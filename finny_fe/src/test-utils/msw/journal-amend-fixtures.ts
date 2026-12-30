import {
  EApiErrorCode,
  ECompanyRole,
  EJournalAttachmentPurpose,
  EJournalBlockerCode,
  EJournalEntryAction,
  EJournalEntryKind,
  EJournalEntryRelation,
  EJournalEntryStatus,
  EJournalIssueCode,
  EJournalIssueSeverity,
  EJournalRevisionKind,
} from '@finny/shared';

import { postedJournalEntryFixture } from './journal-fixtures';

import type {
  IAmendedJournalEntry,
  IAmendJournalEntryInput,
  IApiErrorResponse,
  IJournalAmendCheck,
  IJournalAttachment,
  IJournalEntry,
  IJournalEntryAttachments,
  IJournalEntryDetail,
  IJournalEntryLine,
  IJournalIssue,
  IJournalRevision,
  IJournalRevisionDetail,
  IReversedJournalEntry,
  IReverseJournalEntryInput,
  IUserRef,
} from '@finny/shared';

const chiefAccountant: IUserRef = { id: 'u-ktt', name: 'Lê Minh Châu' };
const orbis = { id: 'p-orbis', code: 'KH00021', name: 'Công ty TNHH Orbis Việt Nam' };
const receivable = { id: 'acc-131', code: '131', name: 'Phải thu của khách hàng' };
const serviceRevenue = { id: 'acc-5113', code: '5113', name: 'Doanh thu cung cấp dịch vụ' };
const outputVat = { id: 'acc-33311', code: '33311', name: 'Thuế GTGT đầu ra phải nộp' };

/** What a line of these entries leaves empty. */
const baseLine: Omit<IJournalEntryLine, 'id' | 'lineNo' | 'account' | 'contraAccountText'> = {
  pairNo: null,
  debit: 0,
  credit: 0,
  partner: null,
  employee: null,
  department: null,
  expenseItem: null,
  project: null,
  projectItem: null,
  fundSource: null,
  dueDate: null,
  foreignAmount: null,
  lineExchangeRate: null,
  rateType: null,
  suggestedBookRate: null,
  rateOverrideReason: null,
  description: null,
  isDeductible: null,
  roundingAdjusted: false,
  payrollMasked: false,
};

const orbisLines = (side: 'original' | 'reversal'): IJournalEntryLine[] => {
  const line = (
    lineNo: number,
    account: IJournalEntryLine['account'],
    amount: number,
    onDebit: boolean,
    contraAccountText: string,
  ): IJournalEntryLine => ({
    ...baseLine,
    id: `jl-${side}-${lineNo}`,
    lineNo,
    account,
    debit: onDebit ? amount : 0,
    credit: onDebit ? 0 : amount,
    partner: account === receivable ? orbis : null,
    contraAccountText,
  });
  const isOriginal = side === 'original';
  return [
    line(1, receivable, 110_000_000, isOriginal, '5113, 33311'),
    line(2, serviceRevenue, 100_000_000, !isOriginal, '131'),
    line(3, outputVat, 10_000_000, !isOriginal, '131'),
  ];
};

const january = {
  id: 'ap-2027-01',
  fiscalYear: 2027,
  startDate: '2027-01-01',
  endDate: '2027-01-31',
  isLocked: false,
};

/**
 * P6-T03-S3: January's consulting invoice to Orbis, posted, then found to be for a contract that
 * was cancelled. On credit: it moves no cash, and has no cash line.
 */
export const orbisJournalEntryFixture: IJournalEntry = {
  ...postedJournalEntryFixture,
  id: 'je-2027-00005',
  postingDate: '2027-01-15',
  documentDate: '2027-01-15',
  documentNumber: 'PKT-2027-00005',
  expectedDocumentNumber: 'PKT-2027-00005',
  entryNumber: 'BT-2027-00005',
  description: 'Doanh thu tư vấn Orbis tháng 01/2027',
  totalAmount: 110_000_000,
  lines: orbisLines('original'),
  cashFlowLines: [],
  missingAttachmentReasons: [],
};

/** On its page, to a chief accountant: the three corrections show (chốt 0, rule 9). */
export const orbisJournalEntryDetailFixture: IJournalEntryDetail = {
  ...orbisJournalEntryFixture,
  period: january,
  needsMisaReexport: false,
  related: [],
  payrollImport: null,
  entryImport: null,
  allowedActions: [
    EJournalEntryAction.Print,
    EJournalEntryAction.Duplicate,
    EJournalEntryAction.Amend,
    EJournalEntryAction.Cancel,
    EJournalEntryAction.Reverse,
    EJournalEntryAction.Attach,
  ],
};

const blocker = (code: EJournalBlockerCode, params: IJournalIssue['params']): IJournalIssue => ({
  code,
  severity: EJournalIssueSeverity.Error,
  params,
});

/** Each reason a correction may not be made, with the `params` of chốt 6a A4. */
export const journalAmendBlockerFixtures = {
  /** UC 4.5, 1b: January is locked. */
  periodLocked: blocker(EJournalBlockerCode.PeriodLocked, { period: '2027-01' }),
  /** A reversal of before v0.4.0 was left as a draft. */
  pendingReversalDraft: blocker(EJournalBlockerCode.PendingReversalDraft, {
    reversalEntryId: 'je-2027-00006',
  }),
  /** UC 4.5, 1f: every period of 2026 is locked; reopen 12/2026. */
  reversalYearHasNoOpenPeriod: blocker(EJournalBlockerCode.ReversalYearHasNoOpenPeriod, {
    fiscalYear: 2026,
    lastPeriod: '2026-12',
  }),
  /** Of BT-2027-00006: cancelled, it would give its original back with a number since used. */
  originalNumberTaken: blocker(EJournalBlockerCode.OriginalNumberTaken, {
    entryNumber: 'BT-2027-00005',
    documentNumber: 'PKT-2027-00005',
    holderNumber: 'BT-2027-00009',
  }),
  /** Of a reversal: cancelled, it would put a salary back that its import took off the books. */
  originalImportCancelled: blocker(EJournalBlockerCode.OriginalImportCancelled, {
    entryNumber: 'BT-2025-00001',
    salaryMonth: '2025-07',
  }),
  /** The same of an entry made of a catch-up file. */
  originalEntryImportCancelled: blocker(EJournalBlockerCode.OriginalEntryImportCancelled, {
    entryNumber: 'BT-2025-00010',
    fileName: 'so-nhat-ky-chung-07-2025.xlsx',
  }),
  /** Of a reversal: cancelled, it would pay somebody twice, whose entry was made again since. */
  originalPaidAgain: blocker(EJournalBlockerCode.OriginalPaidAgain, {
    entryNumber: 'BT-2025-00001',
    salaryMonth: '2025-07',
    holderId: 'je-2025-00004',
    holderStatus: EJournalEntryStatus.Posted,
    holderNumber: 'BT-2025-00004',
    holderDate: '2025-07-31',
  }),
} satisfies Record<string, IJournalIssue>;

const allowed = { allowed: true, blockers: [] };

/** Route 3.1 for BT-2027-00005 while January is open: everything may be done. */
export const journalAmendCheckFixture: IJournalAmendCheck = {
  amend: allowed,
  cancel: allowed,
  reverse: allowed,
  amendPostingDateRange: { from: '2027-01-01', to: '2027-01-31' },
  // From the posting date of the entry on (UC 4.5, 1k).
  reversalPostingDateRange: { from: '2027-01-15', to: '2027-01-31' },
};

/**
 * Once January is locked: amending and cancelling wait for it to reopen; reversing goes into
 * February, the next open period (QT-24.1).
 */
export const lockedJournalAmendCheckFixture: IJournalAmendCheck = {
  ...journalAmendCheckFixture,
  amend: { allowed: false, blockers: [journalAmendBlockerFixtures.periodLocked] },
  cancel: { allowed: false, blockers: [journalAmendBlockerFixtures.periodLocked] },
  amendPostingDateRange: null,
  reversalPostingDateRange: { from: '2027-02-01', to: '2027-02-28' },
};

/** A reversal of before v0.4.0 was left as a draft: it is deleted before another one is made. */
export const pendingReversalAmendCheckFixture: IJournalAmendCheck = {
  ...journalAmendCheckFixture,
  reverse: { allowed: false, blockers: [journalAmendBlockerFixtures.pendingReversalDraft] },
  reversalPostingDateRange: null,
};

const amendReason = 'Ghi sai diễn giải theo hợp đồng tư vấn';

/** "Lưu thay đổi": the description corrected, the rest as posted. */
export const amendJournalEntryInputFixture: IAmendJournalEntryInput = {
  version: orbisJournalEntryFixture.version,
  reason: amendReason,
  entry: {
    postingDate: orbisJournalEntryFixture.postingDate,
    documentDate: orbisJournalEntryFixture.documentDate,
    description: 'Doanh thu tư vấn Orbis theo HĐ 12/2026/ORB',
    currencyCode: orbisJournalEntryFixture.currencyCode,
    templateId: null,
    inputMode: orbisJournalEntryFixture.inputMode,
    // Each line keeps its id: changed in place, not deleted and made again (D-14).
    lines: orbisJournalEntryFixture.lines.map((line) => ({
      id: line.id,
      pairNo: line.pairNo,
      accountId: line.account.id,
      debit: line.debit,
      credit: line.credit,
      description: line.description,
      partnerId: line.partner?.id ?? null,
      employeeId: null,
      departmentId: null,
      expenseItemId: null,
      projectId: null,
      projectItemId: null,
      fundSourceId: null,
      dueDate: line.dueDate,
      foreignAmount: null,
      rateType: null,
    })),
    attachments: [],
    cashFlowOverrides: [],
  },
};

const amendedEntry: IJournalEntryDetail = {
  ...orbisJournalEntryDetailFixture,
  description: amendJournalEntryInputFixture.entry.description,
  revisionCount: 1,
  version: orbisJournalEntryFixture.version + 1,
  updatedBy: chiefAccountant,
  updatedAt: '2027-01-20T03:10:00.000Z',
  // Exported to MISA before: "Cần xuất lại" (UC 4.5, 6a).
  needsMisaReexport: true,
};

/** Route 3.2: revision 1 written. */
export const amendedJournalEntryFixture: IAmendedJournalEntry = {
  entry: amendedEntry,
  revisionNo: 1,
  notices: [],
};

/** Route 3.3: cancelled, out of the books. */
export const cancelledJournalEntryDetailFixture: IJournalEntryDetail = {
  ...orbisJournalEntryDetailFixture,
  status: EJournalEntryStatus.Cancelled,
  version: orbisJournalEntryFixture.version + 1,
  revisionCount: 1,
  cancelledBy: chiefAccountant,
  cancelledAt: '2027-01-20T03:10:00.000Z',
  cancelReason: 'Hợp đồng tư vấn với Orbis đã hủy trước khi xuất hóa đơn',
  allowedActions: [EJournalEntryAction.Print, EJournalEntryAction.Duplicate],
};

/** "Ghi đảo" on 25/01/2027, on the ground of the contract's termination. */
export const reverseJournalEntryInputFixture: IReverseJournalEntryInput = {
  version: orbisJournalEntryFixture.version,
  postingDate: '2027-01-25',
  reversalBasis: 'Biên bản thanh lý hợp đồng tư vấn với Orbis',
  basisFileIds: ['sf-basis-1'],
};

const basisFile: IJournalAttachment = {
  id: 'ja-basis-1',
  storedFileId: 'sf-basis-1',
  fileName: 'bien-ban-thanh-ly-orbis.pdf',
  byteSize: 214_530,
  purpose: EJournalAttachmentPurpose.ReversalBasis,
  fileCategory: null,
  note: null,
  attachedBy: chiefAccountant,
  attachedAt: '2027-01-25T02:00:00.000Z',
  version: 1,
};

/** Route 3.4: BT-2027-00006 posted, the sides of BT-2027-00005 swapped. */
export const reversedJournalEntryFixture: IReversedJournalEntry = {
  entry: {
    ...orbisJournalEntryFixture,
    id: 'je-2027-00006',
    kind: EJournalEntryKind.Reversal,
    postingDate: '2027-01-25',
    documentDate: '2027-01-25',
    documentNumber: 'PKT-2027-00006',
    expectedDocumentNumber: 'PKT-2027-00006',
    entryNumber: 'BT-2027-00006',
    description: 'Đảo BT-2027-00005: Doanh thu tư vấn Orbis tháng 01/2027',
    reversesEntryId: orbisJournalEntryFixture.id,
    reversalBasis: reverseJournalEntryInputFixture.reversalBasis,
    version: 2,
    createdBy: chiefAccountant,
    createdAt: '2027-01-25T02:00:00.000Z',
    updatedAt: '2027-01-25T02:00:00.000Z',
    postedBy: chiefAccountant,
    postedAt: '2027-01-25T02:00:00.000Z',
    lines: orbisLines('reversal'),
    attachments: [basisFile],
  },
};

/** The original once its reversal is posted. */
export const reversedOrbisJournalEntryDetailFixture: IJournalEntryDetail = {
  ...orbisJournalEntryDetailFixture,
  status: EJournalEntryStatus.Reversed,
  version: orbisJournalEntryFixture.version + 1,
  related: [
    {
      relation: EJournalEntryRelation.Reversal,
      id: reversedJournalEntryFixture.entry.id,
      entryNumber: 'BT-2027-00006',
      status: EJournalEntryStatus.Posted,
      kind: EJournalEntryKind.Reversal,
      postingDate: '2027-01-25',
      reason: reverseJournalEntryInputFixture.reversalBasis,
    },
  ],
  allowedActions: [
    EJournalEntryAction.Print,
    EJournalEntryAction.Duplicate,
    EJournalEntryAction.Redo,
    EJournalEntryAction.Attach,
  ],
};

/** The reversal on its own page: amended and cancelled as any posted entry (UC 4.5, 1d). */
export const orbisReversalDetailFixture: IJournalEntryDetail = {
  ...reversedJournalEntryFixture.entry,
  period: january,
  needsMisaReexport: false,
  related: [
    {
      relation: EJournalEntryRelation.Original,
      id: orbisJournalEntryFixture.id,
      entryNumber: 'BT-2027-00005',
      status: EJournalEntryStatus.Reversed,
      kind: EJournalEntryKind.Normal,
      postingDate: '2027-01-15',
      reason: null,
    },
  ],
  payrollImport: null,
  entryImport: null,
  allowedActions: [
    EJournalEntryAction.Print,
    EJournalEntryAction.Amend,
    EJournalEntryAction.Cancel,
    EJournalEntryAction.Attach,
  ],
};

const amendRevision: IJournalRevision = {
  revisionNo: 1,
  kind: EJournalRevisionKind.Amend,
  actor: chiefAccountant,
  at: '2027-01-20T03:10:00.000Z',
  reason: amendReason,
};

/** Route 3.5: the amendment above, newest first. */
export const journalRevisionsFixture: IJournalRevision[] = [amendRevision];

const snapshotOf = ({
  postingDate,
  documentDate,
  documentType,
  documentNumber,
  description,
  currencyCode,
  exchangeRate,
  template,
  totalAmount,
  lines,
  attachments,
  cashFlowLines,
}: IJournalEntry): IJournalRevisionDetail['before'] => ({
  postingDate,
  documentDate,
  documentType,
  documentNumber,
  description,
  currencyCode,
  exchangeRate,
  template,
  totalAmount,
  lines,
  attachments,
  cashFlowLines,
});

/** Route 3.6, "Xem bản chụp" of revision 1. */
export const journalRevisionDetailFixture: IJournalRevisionDetail = {
  ...amendRevision,
  before: snapshotOf(orbisJournalEntryFixture),
  after: snapshotOf(amendedEntry),
};

/** The file of P6-T03-S13 (there on BT-2027-00002), attached after posting. */
export const contractAttachmentFixture: IJournalAttachment = {
  id: 'ja-contract-1',
  storedFileId: 'sf-contract-1',
  fileName: 'hop-dong-thue-2027.pdf',
  byteSize: 1_204_311,
  purpose: EJournalAttachmentPurpose.Evidence,
  fileCategory: 'Hợp đồng',
  note: null,
  attachedBy: chiefAccountant,
  attachedAt: '2027-01-21T08:00:00.000Z',
  version: 1,
};

/** Route 3.7: the contract attached. */
export const journalEntryAttachmentsFixture: IJournalEntryAttachments = {
  version: orbisJournalEntryFixture.version + 1,
  attachments: [contractAttachmentFixture],
  missingAttachmentReasons: [],
};

/** Route 3.8: the contract detached again. */
export const journalEntryNoAttachmentsFixture: IJournalEntryAttachments = {
  version: orbisJournalEntryFixture.version + 2,
  attachments: [],
  missingAttachmentReasons: [],
};

/** Route 3.10: its note written. */
export const updatedContractAttachmentFixture: IJournalAttachment = {
  ...contractAttachmentFixture,
  note: 'Bản ký ngày 02/01/2027',
  version: 2,
};

/** P6-T03-S10: the line on 111 names no fund source. */
const fundSourceMissing: IJournalIssue = {
  code: EJournalIssueCode.LineFundSourceRequired,
  severity: EJournalIssueSeverity.Error,
  lineNo: 2,
  field: 'fundSourceId',
};

/** A reversal dated in the locked 12/2026: the error sits at the field (chốt 6a A9). */
const postingDateNotOpen: IJournalIssue = {
  code: EJournalIssueCode.PeriodNotOpen,
  severity: EJournalIssueSeverity.Error,
  field: 'postingDate',
  params: { period: '2026-12' },
};

/** A reversal dated in 2028 while the statements of 2027 are not issued (QT-24.1). */
const postingDateOtherYear: IJournalIssue = {
  ...blocker(EJournalBlockerCode.ReversalDateOtherFiscalYear, { fiscalYear: 2027 }),
  field: 'postingDate',
};

/** The number typed for the reversal already stands in its cycle (M-19). */
const documentNumberTaken: IJournalIssue = {
  code: EJournalIssueCode.DocumentNumberDuplicate,
  severity: EJournalIssueSeverity.Error,
  field: 'documentNumber',
  params: { cycleKey: '2027' },
};

interface IRefusalFixture {
  status: number;
  body: Pick<IApiErrorResponse, 'code' | 'mentions' | 'details' | 'fieldErrors'>;
}

/**
 * Each refusal of routes 3.1 to 3.10 as the backend sends it. A test answers the route with it:
 * `HttpResponse.json(body, { status })`. The statuses stand in until the backend fixes them (chốt 8).
 */
export const journalAmendRefusalFixtures = {
  /** 3.2, 3.3: January was locked after the check. */
  amendBlocked: {
    status: 409,
    body: {
      code: EApiErrorCode.JournalEntryAmendBlocked,
      details: [journalAmendBlockerFixtures.periodLocked],
    },
  },
  /** 3.4: every period of 2026 is locked. */
  reversalYearLocked: {
    status: 409,
    body: {
      code: EApiErrorCode.JournalEntryAmendBlocked,
      details: [journalAmendBlockerFixtures.reversalYearHasNoOpenPeriod],
    },
  },
  /** 3.2: the amended entry cannot go to the books. */
  postBlocked: {
    status: 422,
    body: { code: EApiErrorCode.JournalEntryPostBlocked, details: [fundSourceMissing] },
  },
  /** 3.2: the form was sent as it was read. */
  noChange: { status: 422, body: { code: EApiErrorCode.JournalEntryNoChange } },
  /** 3.4: the posting date is in a period that is not open. */
  reversalDateNotOpen: {
    status: 422,
    body: { code: EApiErrorCode.JournalEntryInvalid, details: [postingDateNotOpen] },
  },
  /** 3.4: the posting date is not in the year of the original. */
  reversalDateOtherYear: {
    status: 422,
    body: { code: EApiErrorCode.JournalEntryInvalid, details: [postingDateOtherYear] },
  },
  /** 3.4: the document number typed is taken. */
  reversalNumberTaken: {
    status: 422,
    body: { code: EApiErrorCode.JournalEntryPostBlocked, details: [documentNumberTaken] },
  },
  /** 3.4: no file of the basis (chốt 6a D10). */
  basisFilesMissing: {
    status: 400,
    body: {
      code: EApiErrorCode.FieldsRejected,
      fieldErrors: [{ field: 'basisFileIds', code: EApiErrorCode.FieldRequired, mentions: [] }],
    },
  },
  /** 3.1 to 3.4: someone else amended, cancelled or reversed the entry first (UC 4.5, 4b). */
  changed: {
    status: 409,
    body: {
      code: EApiErrorCode.JournalEntryChanged,
      mentions: [
        'BT-2027-00005',
        chiefAccountant.name,
        ECompanyRole.ChiefAccountant,
        '2027-01-20T03:10:00.000Z',
      ],
    },
  },
  /** The same, by the user in another browser tab. */
  changedByYou: {
    status: 409,
    body: {
      code: EApiErrorCode.JournalEntryChangedByYou,
      mentions: ['BT-2027-00005', '2027-01-20T03:10:00.000Z'],
    },
  },
  /** 3.7, 3.8: a posted entry takes or loses a file only with a reason. */
  attachmentReasonRequired: {
    status: 422,
    body: { code: EApiErrorCode.AttachmentReasonRequired },
  },
  /** 3.7, 3.8, 3.10: the period of the posted entry is locked. */
  attachmentPeriodLocked: {
    status: 409,
    body: { code: EApiErrorCode.AttachmentPeriodLocked, mentions: ['2027-01'] },
  },
  /** 3.7, 3.8, 3.10: someone else changed the entry, or the file, first. */
  stale: { status: 409, body: { code: EApiErrorCode.JournalEntryStale } },
  notFound: { status: 404, body: { code: EApiErrorCode.JournalEntryNotFound } },
} satisfies Record<string, IRefusalFixture>;
