import {
  ACCOUNTING_CURRENCY,
  ECashFlowClassification,
  ECashFlowDirection,
  ECashFlowIndicatorSource,
  ECashSourceKind,
  EDocumentNumberSource,
  EJournalEntryAction,
  EJournalEntryCopyKind,
  EJournalEntryInputMode,
  EJournalEntryKind,
  EJournalEntryOrigin,
  EJournalEntryRelation,
  EJournalEntryStatus,
  EJournalIssueCode,
  EJournalIssueSeverity,
  EMissingAttachmentReason,
  EPostingSuggestionKind,
  EReconciliationRunKind,
  PROJECT_COST_ITEM_CODE,
} from '@finny/shared';

import type {
  IAccountingLookups,
  IAccountingOverview,
  IBookFilterLookups,
  IBookRate,
  ICashFlowLine,
  ICreateJournalEntryInput,
  IEmployeeLookup,
  IJournalEntry,
  IJournalEntryCopy,
  IJournalEntryDetail,
  IJournalEntryInput,
  IJournalEntryLine,
  IJournalEntryLineInput,
  IJournalEntryPreview,
  IJournalIssue,
  INextDocumentNumber,
  IPostedJournalEntry,
  IPostingSuggestions,
  ISavedJournalEntry,
  IUploadedJournalFile,
  TJournalEntryCopyLine,
} from '@finny/shared';

const author = { id: 'u-ketoan', name: 'Trần Thị Bình' };
const rentAccount = { id: 'acc-6427', code: '6427', name: 'Chi phí dịch vụ mua ngoài' };
const bankAccount = { id: 'acc-1121', code: '1121', name: 'Tiền gửi ngân hàng VND' };
const rentItem = { id: 'ei-rent', code: 'CP012', name: 'Thuê văn phòng' };
const fundSource = { id: 'fs-vcb', code: 'VCB01', name: 'Vietcombank 0071 000 123' };
const rentPaid = { id: 'cfi-02', code: '02', name: 'Tiền chi trả cho người cung cấp' };

const emptyCopyLine: Omit<TJournalEntryCopyLine, 'lineNo' | 'account'> = {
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
  rateOverrideReason: null,
  description: null,
};

const emptyLine = {
  ...emptyCopyLine,
  suggestedBookRate: null,
  isDeductible: null,
  roundingAdjusted: false,
  payrollMasked: false,
};

const rentLine: IJournalEntryLine = {
  ...emptyLine,
  id: 'jl-1',
  lineNo: 1,
  account: rentAccount,
  debit: 30_000_000,
  department: { id: 'd-ktoan', code: 'KT', name: 'Phòng Kế toán' },
  expenseItem: rentItem,
  contraAccountText: '1121',
};

const bankLine: IJournalEntryLine = {
  ...emptyLine,
  id: 'jl-2',
  lineNo: 2,
  account: bankAccount,
  credit: 30_000_000,
  fundSource,
  contraAccountText: '6427',
};

const cashFlowLine: ICashFlowLine = {
  id: 'cf-1',
  version: 1,
  lineNo: 2,
  groupNo: 1,
  partNo: 1,
  direction: ECashFlowDirection.Out,
  amount: 30_000_000,
  contraAccountText: '6427',
  classification: ECashFlowClassification.Classified,
  indicator: rentPaid,
  source: ECashFlowIndicatorSource.Auto,
};

/** January's office rent, paid by transfer: a draft made by hand, without its file yet. */
export const journalEntryFixture: IJournalEntry = {
  id: 'je-1',
  status: EJournalEntryStatus.Draft,
  kind: EJournalEntryKind.Normal,
  origin: EJournalEntryOrigin.Manual,
  postingDate: '2027-01-12',
  documentDate: '2027-01-12',
  documentType: { id: 'dt-pkt', code: 'PKT', name: 'Phiếu kế toán' },
  documentNumber: null,
  expectedDocumentNumber: 'PKT-2027-00001',
  documentNumberSource: EDocumentNumberSource.System,
  description: 'Thuê văn phòng tháng 1',
  currencyCode: ACCOUNTING_CURRENCY,
  exchangeRate: '1.000000',
  template: null,
  inputMode: EJournalEntryInputMode.Line,
  entryNumber: null,
  totalAmount: 30_000_000,
  reversesEntryId: null,
  reversalBasis: null,
  copiedFromEntryId: null,
  copyKind: null,
  revisionCount: 0,
  version: 1,
  createdBy: author,
  createdAt: '2027-01-12T02:15:30.123Z',
  updatedBy: null,
  updatedAt: '2027-01-12T02:15:30.123Z',
  postedBy: null,
  postedAt: null,
  cancelledBy: null,
  cancelledAt: null,
  cancelReason: null,
  lines: [rentLine, bankLine],
  attachments: [],
  cashFlowLines: [cashFlowLine],
  missingAttachmentReasons: [EMissingAttachmentReason.DocumentType],
};

/** The same entry once posted: it has its two numbers. */
export const postedJournalEntryFixture: IJournalEntry = {
  ...journalEntryFixture,
  status: EJournalEntryStatus.Posted,
  documentNumber: 'PKT-2027-00001',
  entryNumber: 'BT-2027-00001',
  version: 2,
  postedBy: author,
  postedAt: '2027-01-12T02:20:00.000Z',
};

const toLineInput = (line: IJournalEntryLine): IJournalEntryLineInput => ({
  pairNo: line.pairNo,
  accountId: line.account.id,
  debit: line.debit,
  credit: line.credit,
  description: line.description,
  partnerId: line.partner?.id ?? null,
  employeeId: line.employee?.id ?? null,
  departmentId: line.department?.id ?? null,
  expenseItemId: line.expenseItem?.id ?? null,
  projectId: line.project?.id ?? null,
  projectItemId: line.projectItem?.id ?? null,
  fundSourceId: line.fundSource?.id ?? null,
  dueDate: line.dueDate,
  foreignAmount: line.foreignAmount,
  rateType: line.rateType,
});

/** What the form sends to make `journalEntryFixture`. */
export const journalEntryInputFixture: IJournalEntryInput & ICreateJournalEntryInput = {
  postingDate: journalEntryFixture.postingDate,
  documentDate: journalEntryFixture.documentDate,
  documentTypeId: 'dt-pkt',
  documentNumberSource: EDocumentNumberSource.System,
  documentNumber: null,
  expectedDocumentNumber: journalEntryFixture.expectedDocumentNumber,
  description: journalEntryFixture.description,
  currencyCode: ACCOUNTING_CURRENCY,
  templateId: null,
  inputMode: EJournalEntryInputMode.Line,
  lines: [rentLine, bankLine].map(toLineInput),
  attachments: [],
  cashFlowOverrides: [],
};

/** Two things that keep an entry from being posted: its period, and a line without its bank. */
export const journalIssueFixtures: IJournalIssue[] = [
  {
    code: EJournalIssueCode.PeriodNotOpen,
    severity: EJournalIssueSeverity.Error,
    field: 'postingDate',
    params: { period: '2027-01' },
  },
  {
    code: EJournalIssueCode.LineFundSourceRequired,
    severity: EJournalIssueSeverity.Error,
    lineNo: 2,
    field: 'fundSourceId',
  },
];

export const savedJournalEntryFixture: ISavedJournalEntry = {
  entry: journalEntryFixture,
  issues: [],
  notices: [],
  postResult: null,
};

export const postedJournalEntryResultFixture: IPostedJournalEntry = {
  entry: postedJournalEntryFixture,
  notices: [],
};

export const journalEntryPreviewFixture: IJournalEntryPreview = {
  issues: [],
  lines: [rentLine, bankLine].map((line) => ({
    lineNo: line.lineNo,
    debit: line.debit,
    credit: line.credit,
    contraAccountText: line.contraAccountText,
    suggestedBookRate: line.suggestedBookRate,
    roundingAdjusted: line.roundingAdjusted,
  })),
  cashFlowLines: [
    {
      lineNo: cashFlowLine.lineNo,
      groupNo: cashFlowLine.groupNo,
      partNo: cashFlowLine.partNo,
      direction: cashFlowLine.direction,
      amount: cashFlowLine.amount,
      contraAccountText: cashFlowLine.contraAccountText,
      classification: cashFlowLine.classification,
      indicator: cashFlowLine.indicator,
      source: cashFlowLine.source,
    },
  ],
  missingAttachmentReasons: [EMissingAttachmentReason.DocumentType],
};

/** The copy of `postedJournalEntryFixture` a month later; its expense item is no longer in use. */
export const journalEntryCopyFixture: IJournalEntryCopy = {
  copiedFromEntryId: postedJournalEntryFixture.id,
  copyKind: EJournalEntryCopyKind.Duplicate,
  postingDate: '2027-02-12',
  documentDate: '2027-02-12',
  documentType: journalEntryFixture.documentType,
  description: journalEntryFixture.description,
  currencyCode: ACCOUNTING_CURRENCY,
  exchangeRate: '1.000000',
  template: null,
  inputMode: EJournalEntryInputMode.Line,
  lines: [
    { ...emptyCopyLine, lineNo: 1, account: rentAccount, debit: 30_000_000 },
    { ...emptyCopyLine, lineNo: 2, account: bankAccount, credit: 30_000_000, fundSource },
  ],
  clearedFields: [{ lineNo: 1, field: 'expenseItemId' }],
};

export const nextDocumentNumberFixture: INextDocumentNumber = {
  number: 'PKT-2027-00001',
  cycleKey: '2027',
  sequenceClosed: false,
  lastIssuedNumber: null,
};

export const postingSuggestionsFixture: IPostingSuggestions = {
  suggestions: [
    {
      kind: EPostingSuggestionKind.History,
      debitAccount: rentAccount,
      creditAccount: bankAccount,
      useCount: 12,
      lastUsedAt: '2026-12-10T03:00:00.000Z',
    },
    {
      kind: EPostingSuggestionKind.Template,
      template: { id: 'tpl-1', code: 'NV015', name: 'Trả tiền thuê văn phòng' },
      lines: [{ debitAccount: rentAccount, creditAccount: bankAccount }],
    },
  ],
  lastExpenseItem: rentItem,
};

export const bookRateFixture: IBookRate = {
  rate: '25150.250000',
  foreignBalance: '12000.00',
  balance: 301_803_000,
};

export const uploadedJournalFileFixture: IUploadedJournalFile = {
  storedFileId: 'sf-1',
  fileName: 'hop-dong-thue.pdf',
  byteSize: 482_133,
  duplicateOf: null,
};

const openPeriod = {
  id: 'ap-2027-01',
  fiscalYear: 2027,
  startDate: '2027-01-01',
  endDate: '2027-01-31',
  isLocked: false,
};

/** The draft on its own page, read by its author: it can be edited, deleted, posted, duplicated. */
export const journalEntryDetailFixture: IJournalEntryDetail = {
  ...journalEntryFixture,
  period: openPeriod,
  needsMisaReexport: false,
  related: [],
  payrollImport: null,
  entryImport: null,
  allowedActions: [
    EJournalEntryAction.Print,
    EJournalEntryAction.Duplicate,
    EJournalEntryAction.EditDraft,
    EJournalEntryAction.DeleteDraft,
    EJournalEntryAction.Post,
  ],
};

/** Once posted, exported to MISA, then reversed by a draft that waits to be posted. */
export const postedJournalEntryDetailFixture: IJournalEntryDetail = {
  ...postedJournalEntryFixture,
  period: openPeriod,
  needsMisaReexport: true,
  related: [
    {
      relation: EJournalEntryRelation.Reversal,
      id: 'je-2',
      entryNumber: null,
      status: EJournalEntryStatus.Draft,
      kind: EJournalEntryKind.Reversal,
      postingDate: '2027-01-20',
      reason: 'Hợp đồng thuê bị hủy',
    },
  ],
  payrollImport: null,
  entryImport: null,
  allowedActions: [EJournalEntryAction.Print, EJournalEntryAction.Duplicate],
};

/** What Mindra chooses from: dong and dollars, two bank accounts, a project with two items. */
export const accountingLookupsFixture: IAccountingLookups = {
  documentTypes: [
    { id: 'dt-pkt', code: 'PKT', name: 'Phiếu kế toán' },
    { id: 'dt-pc', code: 'PC', name: 'Phiếu chi' },
  ],
  currencies: [
    { code: ACCOUNTING_CURRENCY, name: 'Đồng Việt Nam', decimals: 0, isBase: true },
    { code: 'USD', name: 'Đô la Mỹ', decimals: 2, isBase: false },
  ],
  cashSources: [
    {
      ...fundSource,
      kind: ECashSourceKind.Bank,
      currencyCode: ACCOUNTING_CURRENCY,
      account: bankAccount,
    },
    {
      id: 'fs-vcb-usd',
      code: 'VCB02',
      name: 'Vietcombank 0071 370 456 (USD)',
      kind: ECashSourceKind.Bank,
      currencyCode: 'USD',
      account: { id: 'acc-1122', code: '1122', name: 'Tiền gửi ngân hàng ngoại tệ' },
    },
  ],
  expenseItems: [
    {
      id: 'ei-office',
      code: 'CP010',
      name: 'Chi phí văn phòng',
      parentId: null,
      level: 1,
      isDeductible: true,
    },
    { ...rentItem, parentId: 'ei-office', level: 2, isDeductible: true },
    {
      id: 'ei-project',
      code: PROJECT_COST_ITEM_CODE,
      name: 'Chi phí cho dự án',
      parentId: null,
      level: 1,
      isDeductible: true,
    },
  ],
  projects: [
    {
      id: 'pj-ocean',
      code: 'DA001',
      name: 'Ocean Park',
      subItems: [
        { id: 'pji-1', code: 'HM01', name: 'Thiết kế', isDeductible: true },
        { id: 'pji-2', code: 'HM02', name: 'Thi công', isDeductible: true },
      ],
    },
    { id: 'pj-sky', code: 'DA002', name: 'Sky Garden', subItems: [] },
  ],
  // A few lines of B03, as in the designs of "Dòng tiền": the totals are listed, never chosen.
  cashFlowIndicators: [
    { ...rentPaid, isTotal: false },
    { id: 'cfi-06', code: '06', name: 'Tiền thu khác từ hoạt động kinh doanh', isTotal: false },
    { id: 'cfi-07', code: '07', name: 'Tiền chi khác cho hoạt động kinh doanh', isTotal: false },
    {
      id: 'cfi-20',
      code: '20',
      name: 'Lưu chuyển tiền thuần từ hoạt động kinh doanh',
      isTotal: true,
    },
    { id: 'cfi-22', code: '22', name: 'Tiền thu từ thanh lý, nhượng bán TSCĐ', isTotal: false },
    { id: 'cfi-34', code: '34', name: 'Tiền trả nợ gốc vay', isTotal: false },
  ],
};

/** What the filters of the books of Mindra offer: each catalogue has a row out of use. */
export const bookFilterLookupsFixture: IBookFilterLookups = {
  documentTypes: [
    { id: 'dt-pkt', code: 'PKT', name: 'Phiếu kế toán', isInUse: true },
    { id: 'dt-old', code: 'PTC', name: 'Phiếu thu cũ', isInUse: false },
  ],
  departments: [
    { id: 'd-ktoan', code: 'KT', name: 'Phòng Kế toán', isInUse: true },
    { id: 'd-old', code: 'TKE', name: 'Phòng Thiết kế', isInUse: false },
  ],
  expenseItems: [
    { id: 'ei-office', code: 'CP010', name: 'Chi phí văn phòng', isInUse: true },
    { id: 'ei-old', code: 'CP090', name: 'Chi phí in ấn', isInUse: false },
  ],
  projects: [
    { id: 'pj-ocean', code: 'DA001', name: 'Ocean Park', isInUse: true },
    { id: 'pj-old', code: 'DA000', name: 'Hoa Lư', isInUse: false },
  ],
  cashSources: [
    { ...fundSource, isInUse: true },
    { id: 'fs-old', code: 'OLD-HL', name: 'Tiền gửi cũ', isInUse: false },
  ],
  authors: [{ id: 'u-kt', name: 'Nguyễn Minh Khoa' }, author],
};

export const employeeLookupFixture: IEmployeeLookup[] = [
  {
    id: 'emp-12',
    code: 'NV0012',
    name: 'Nguyễn Văn An',
    department: { id: 'd-ktoan', code: 'KT', name: 'Phòng Kế toán' },
    isResigned: false,
  },
  // Found by name after leaving (FIN-01 QT-43.1b).
  {
    id: 'emp-31',
    code: 'NV0031',
    name: 'Lê Thị An Nhiên',
    department: { id: 'd-ktoan', code: 'KT', name: 'Phòng Kế toán' },
    isResigned: true,
  },
];

/** Figma 385:700 as Mindra sees it on 28/01/2027, with one earlier period that is locked. */
export const accountingOverviewFixture: IAccountingOverview = {
  periods: [
    openPeriod,
    {
      id: 'ap-2026-12',
      fiscalYear: 2026,
      startDate: '2026-12-01',
      endDate: '2026-12-31',
      isLocked: true,
    },
  ],
  currentPeriodId: 'ap-2027-01',
  draftCount: 2,
  reconciliation: {
    lastRun: { kind: EReconciliationRunKind.Nightly, finishedAt: '2027-01-28T16:00:00.000Z' },
    openDiscrepancyCount: 1,
  },
  catchUp: { from: '2025-07-01', to: '2026-12-31' },
  payrollImportCount: 3,
  entryImportCount: 2,
};
