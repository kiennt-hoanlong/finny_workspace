import {
  EApiErrorCode,
  EJournalBlockerCode,
  EJournalEntryStatus,
  EJournalIssueCode,
  EJournalIssueSeverity,
  EPayrollFileIssueCode,
  EPayrollImportColumn,
  EPayrollImportSkipReason,
  EPayrollImportStatus,
  PAYROLL_IMPORT_AMOUNT_COLUMNS,
} from '@finny/shared';

import type {
  IApiErrorResponse,
  ICodedRef,
  IJournalIssue,
  IPayrollFileIssue,
  IPayrollImport,
  IPayrollImportDetail,
  IPayrollImportEntry,
  IPostedPayrollImport,
  IUserRef,
  TPayrollColumnTotals,
} from '@finny/shared';

import type { IPaginatedResponse } from '@/lib';

const chiefAccountant: IUserRef = { id: 'u-ktt', name: 'Lê Minh Châu' };
const accountant: IUserRef = { id: 'u-ketoan', name: 'Trần Thị Bình' };

/** Who Mindra pays, in the order of their codes. NV-0012 resigned before 09/2026. */
const STAFF: readonly (readonly [code: string, name: string])[] = [
  ['NV-0001', 'Nguyễn Hoàng Anh'],
  ['NV-0002', 'Trần Minh Đức'],
  ['NV-0003', 'Lê Thị Hạnh'],
  ['NV-0004', 'Phạm Quốc Huy'],
  ['NV-0005', 'Vũ Thị Lan'],
  ['NV-0006', 'Đặng Văn Long'],
  ['NV-0007', 'Bùi Thị Mai'],
  ['NV-0008', 'Đỗ Thành Nam'],
  ['NV-0009', 'Hồ Thị Ngọc'],
  ['NV-0010', 'Ngô Đức Phúc'],
  ['NV-0011', 'Dương Thị Quỳnh'],
  ['NV-0013', 'Lý Văn Sơn'],
  ['NV-0014', 'Phan Thị Thảo'],
  ['NV-0015', 'Trịnh Công Tuấn'],
  ['NV-0016', 'Đinh Thị Uyên'],
  ['NV-0017', 'Lâm Quang Vinh'],
  ['NV-0018', 'Mai Thị Xuân'],
  ['NV-0019', 'Tô Hải Yến'],
];

interface IPayslip {
  employee: ICodedRef;
  amounts: TPayrollColumnTotals;
}

/** A row of the file at the usual rates, on a salary that grows down the file: whole dong only. */
const composePayslip = ([code, name]: readonly [string, string], index: number): IPayslip => {
  const salary = 12_000_000 + index * 500_000;
  const allowance = 1_000_000;
  const employeeSocialInsurance = (salary * 8) / 100;
  const employeeHealthInsurance = (salary * 15) / 1000;
  const employeeUnemploymentInsurance = salary / 100;
  const personalIncomeTax = Math.max(0, salary - 15_000_000) / 20;
  const advanceDeduction = index === 2 ? 1_000_000 : 0;
  const withheld =
    employeeSocialInsurance +
    employeeHealthInsurance +
    employeeUnemploymentInsurance +
    personalIncomeTax +
    advanceDeduction;
  return {
    employee: { id: `emp-${code}`, code, name },
    amounts: {
      salary,
      allowance,
      employeeSocialInsurance,
      employeeHealthInsurance,
      employeeUnemploymentInsurance,
      personalIncomeTax,
      netPay: salary + allowance - withheld,
      companySocialInsurance: (salary * 175) / 1000,
      companyHealthInsurance: (salary * 3) / 100,
      companyUnemploymentInsurance: salary / 100,
      unionFee: (salary * 2) / 100,
      advanceDeduction,
      otherDeduction: 0,
    },
  };
};

const NO_AMOUNTS: TPayrollColumnTotals = {
  salary: 0,
  allowance: 0,
  employeeSocialInsurance: 0,
  employeeHealthInsurance: 0,
  employeeUnemploymentInsurance: 0,
  personalIncomeTax: 0,
  netPay: 0,
  companySocialInsurance: 0,
  companyHealthInsurance: 0,
  companyUnemploymentInsurance: 0,
  unionFee: 0,
  advanceDeduction: 0,
  otherDeduction: 0,
};

const addAmounts = (total: TPayrollColumnTotals, { amounts }: IPayslip): TPayrollColumnTotals =>
  PAYROLL_IMPORT_AMOUNT_COLUMNS.reduce(
    (sum, column) => ({ ...sum, [column]: sum[column] + amounts[column] }),
    total,
  );

/** Bảng 4.16b: every column is a debit of the entry but the net pay, which is what 334 is left with. */
const sumDebits = ({ amounts }: IPayslip): number =>
  PAYROLL_IMPORT_AMOUNT_COLUMNS.reduce(
    (sum, column) => (column === EPayrollImportColumn.NetPay ? sum : sum + amounts[column]),
    0,
  );

const payslipsOf = ({ employeeCount }: Pick<IPayrollImport, 'employeeCount'>): IPayslip[] =>
  STAFF.slice(0, employeeCount).map(composePayslip);

/** "09/2026" of "2026-09". */
const toMonthLabel = (salaryMonth: string): string =>
  `${salaryMonth.slice(5)}/${salaryMonth.slice(0, 4)}`;

type TImportSeed = Pick<
  IPayrollImport,
  'salaryMonth' | 'createdBy' | 'createdAt' | 'employeeCount' | 'status' | 'version'
> &
  Partial<IPayrollImportDetail>;

const composeDetail = (seed: TImportSeed): IPayrollImportDetail => {
  const payslips = payslipsOf(seed);
  return {
    id: `pi-${seed.salaryMonth}`,
    fileName: `bang-luong-${toMonthLabel(seed.salaryMonth).replace('/', '-')}.xlsx`,
    skippedCount: 0,
    totalAmount: payslips.reduce((sum, payslip) => sum + sumDebits(payslip), 0),
    payrollMasked: false,
    columnTotals: payslips.reduce(addAmounts, NO_AMOUNTS),
    skipped: [],
    postedBy: null,
    postedAt: null,
    cancelledBy: null,
    cancelledAt: null,
    cancelReason: null,
    ...seed,
  };
};

/** What the list, the upload and the cancellation answer of an import: not what only its page has. */
const toImport = (detail: IPayrollImportDetail): IPayrollImport => ({
  id: detail.id,
  salaryMonth: detail.salaryMonth,
  fileName: detail.fileName,
  createdBy: detail.createdBy,
  createdAt: detail.createdAt,
  employeeCount: detail.employeeCount,
  skippedCount: detail.skippedCount,
  status: detail.status,
  totalAmount: detail.totalAmount,
  payrollMasked: detail.payrollMasked,
  version: detail.version,
});

/**
 * Design 4.16 bước 4: the payroll of 09/2026, just taken in. 16 employees have their draft entry,
 * 2 were left out: one code Mindra has no record of, one employee who had resigned.
 */
export const payrollImportDraftDetailFixture = composeDetail({
  salaryMonth: '2026-09',
  createdBy: chiefAccountant,
  createdAt: '2027-01-07T08:40:00.000Z',
  employeeCount: 16,
  skippedCount: 2,
  status: EPayrollImportStatus.Draft,
  version: 1,
  skipped: [
    {
      lineNo: 9,
      employeeCode: 'NV-0031',
      jobTitle: null,
      reason: EPayrollImportSkipReason.EmployeeNotFound,
    },
    {
      lineNo: 14,
      employeeCode: 'NV-0012',
      jobTitle: 'Nhân viên kho',
      reason: EPayrollImportSkipReason.EmployeeResigned,
    },
  ],
});

/** 12/2026: posted, nobody left out. */
export const payrollImportPostedDetailFixture = composeDetail({
  salaryMonth: '2026-12',
  createdBy: chiefAccountant,
  createdAt: '2027-01-05T03:20:00.000Z',
  employeeCount: 18,
  status: EPayrollImportStatus.Posted,
  version: 2,
  postedBy: chiefAccountant,
  postedAt: '2027-01-05T03:32:00.000Z',
});

const novemberDetail = composeDetail({
  salaryMonth: '2026-11',
  createdBy: chiefAccountant,
  createdAt: '2027-01-05T02:45:00.000Z',
  employeeCount: 18,
  status: EPayrollImportStatus.Posted,
  version: 2,
  postedBy: chiefAccountant,
  postedAt: '2027-01-05T02:58:00.000Z',
});

/** 10/2026: posted, then cancelled as a whole. Its entries keep their numbers. */
export const payrollImportCancelledDetailFixture = composeDetail({
  salaryMonth: '2026-10',
  createdBy: accountant,
  createdAt: '2027-01-04T09:10:00.000Z',
  employeeCount: 17,
  status: EPayrollImportStatus.Cancelled,
  version: 3,
  postedBy: chiefAccountant,
  postedAt: '2027-01-04T09:25:00.000Z',
  cancelledBy: chiefAccountant,
  cancelledAt: '2027-01-05T01:50:00.000Z',
  cancelReason: 'Nhập nhầm tệp bảng lương của tháng 11',
});

/** Every import Mindra has, newest first: one not posted yet, two posted, one cancelled. */
export const payrollImportDetailFixtures: IPayrollImportDetail[] = [
  payrollImportDraftDetailFixture,
  payrollImportPostedDetailFixture,
  novemberDetail,
  payrollImportCancelledDetailFixture,
];

const composePage = <TItem>(items: TItem[]): IPaginatedResponse<TItem> => ({
  items,
  meta: { page: 1, limit: 50, total: items.length, totalPages: items.length > 0 ? 1 : 0 },
});

/** What an upload answers: the import of 09/2026, not posted yet. */
export const payrollImportFixture: IPayrollImport = toImport(payrollImportDraftDetailFixture);

export const payrollImportPageFixture = composePage(payrollImportDetailFixtures.map(toImport));

export const emptyPayrollImportPageFixture = composePage<IPayrollImport>([]);

const ENTRY_STATUS = {
  [EPayrollImportStatus.Draft]: EJournalEntryStatus.Draft,
  [EPayrollImportStatus.Posted]: EJournalEntryStatus.Posted,
  [EPayrollImportStatus.Cancelled]: EJournalEntryStatus.Cancelled,
} as const satisfies Record<EPayrollImportStatus, EJournalEntryStatus>;

/** The first entry number of each import, in the order they were posted in. */
const FIRST_ENTRY_NO: Partial<Record<string, number>> = {
  [payrollImportCancelledDetailFixture.id]: 1,
  [novemberDetail.id]: 18,
  [payrollImportPostedDetailFixture.id]: 36,
  [payrollImportDraftDetailFixture.id]: 54,
};

const toEntryNumber = ({ id }: IPayrollImport, index: number): string =>
  `BT-2026-${String((FIRST_ENTRY_NO[id] ?? 1) + index).padStart(5, '0')}`;

/** The last day of the salary month: `2026-09-30`. */
const toPostingDate = (salaryMonth: string): string => {
  const [year, month] = salaryMonth.split('-').map(Number);
  return new Date(Date.UTC(year ?? 0, month ?? 0, 0)).toISOString().slice(0, 10);
};

/** The entries of an import as its status leaves them: one an employee, by employee code. */
export const composePayrollImportEntryPage = (
  detail: IPayrollImportDetail,
): IPaginatedResponse<IPayrollImportEntry> => {
  const isDraft = detail.status === EPayrollImportStatus.Draft;
  const isMasked = detail.payrollMasked;
  return composePage(
    payslipsOf(detail).map((payslip, index) => ({
      id: `je-${detail.id}-${String(index + 1).padStart(2, '0')}`,
      entryNumber: isDraft ? null : toEntryNumber(detail, index),
      postingDate: toPostingDate(detail.salaryMonth),
      status: ENTRY_STATUS[detail.status],
      employee: isMasked ? null : payslip.employee,
      description: isMasked
        ? null
        : `Lương tháng ${toMonthLabel(detail.salaryMonth)} ${payslip.employee.code}`,
      totalAmount: isMasked ? null : sumDebits(payslip),
      payrollMasked: isMasked,
    })),
  );
};

/** "Bút toán của lần nhập" of 09/2026: 16 drafts, none with a number yet. */
export const payrollImportEntryPageFixture = composePayrollImportEntryPage(
  payrollImportDraftDetailFixture,
);

/** What someone who may not see pay gets of the same import: no amount, no name (QT-59 d). */
export const maskedPayrollImportDetailFixture: IPayrollImportDetail = {
  ...payrollImportDraftDetailFixture,
  totalAmount: null,
  columnTotals: null,
  payrollMasked: true,
};

export const maskedPayrollImportEntryPageFixture = composePayrollImportEntryPage(
  maskedPayrollImportDetailFixture,
);

/** What posting an import answers: the import one version on, and the numbers its entries got. */
export const toPostedPayrollImport = (detail: IPayrollImportDetail): IPostedPayrollImport => ({
  payrollImport: {
    ...toImport(detail),
    status: EPayrollImportStatus.Posted,
    version: detail.version + 1,
  },
  entryNumbers: {
    first: toEntryNumber(detail, 0),
    last: toEntryNumber(detail, detail.employeeCount - 1),
  },
});

/** What cancelling an import answers. */
export const toCancelledPayrollImport = (detail: IPayrollImportDetail): IPayrollImport => ({
  ...toImport(detail),
  status: EPayrollImportStatus.Cancelled,
  version: detail.version + 1,
});

/** Design 4.16 bước 6: 09/2026 posted, BT-2026-00054 to BT-2026-00069. */
export const postedPayrollImportFixture = toPostedPayrollImport(payrollImportDraftDetailFixture);

/** 12/2026 once cancelled. */
export const cancelledPayrollImportFixture = toCancelledPayrollImport(
  payrollImportPostedDetailFixture,
);

/** What the template and an uploaded file are answered with: the handlers send no real workbook. */
export const payrollImportTemplateFixture = 'xlsx: mau-bang-luong-nhap-bu';
export const payrollImportFileFixture = 'xlsx: bang-luong-09-2026';

/** A file of 09/2026 wrong on three rows, one issue of each kind a row can have (2c to 2k). */
export const payrollFileIssueFixtures: IPayrollFileIssue[] = [
  {
    code: EPayrollFileIssueCode.NetPayMismatch,
    lineNo: 2,
    field: EPayrollImportColumn.NetPay,
    params: { netPay: 19_800_000, expected: 19_780_000 },
  },
  {
    code: EPayrollFileIssueCode.ExpenseAccountInvalid,
    lineNo: 2,
    field: EPayrollImportColumn.ExpenseAccount,
    params: { accountCode: '6429' },
  },
  {
    code: EPayrollFileIssueCode.MonthMismatch,
    lineNo: 3,
    field: EPayrollImportColumn.SalaryMonth,
    params: { salaryMonth: '08/2026', selectedMonth: '2026-09' },
  },
  {
    code: EPayrollFileIssueCode.AmountInvalid,
    lineNo: 3,
    field: EPayrollImportColumn.Salary,
    params: { columns: [EPayrollImportColumn.Salary, EPayrollImportColumn.Allowance] },
  },
  {
    code: EPayrollFileIssueCode.DepartmentRequired,
    lineNo: 3,
    field: EPayrollImportColumn.Department,
    params: { accountCode: '6421' },
  },
  {
    code: EPayrollFileIssueCode.EmployeeDuplicate,
    lineNo: 5,
    field: EPayrollImportColumn.EmployeeCode,
    params: { employeeCode: 'NV-0001', firstLineNo: 2 },
  },
  {
    code: EPayrollFileIssueCode.DepartmentInvalid,
    lineNo: 5,
    field: EPayrollImportColumn.Department,
    params: { departmentCode: 'KTX' },
  },
];

/** 2a: the file is not the template. Of the whole file, so without a row. */
export const payrollFileTemplateIssueFixtures: IPayrollFileIssue[] = [
  { code: EPayrollFileIssueCode.TemplateMismatch },
];

/** Two drafts of 09/2026 that keep the whole import from being posted. */
export const payrollImportPostIssueFixtures: IJournalIssue[] = [
  {
    code: EJournalIssueCode.LinePartyRequired,
    severity: EJournalIssueSeverity.Error,
    entryId: 'je-pi-2026-09-03',
    lineNo: 2,
    field: 'employeeId',
    params: { employeeCode: 'NV-0003' },
  },
  {
    code: EJournalIssueCode.EntryUnbalanced,
    severity: EJournalIssueSeverity.Error,
    entryId: 'je-pi-2026-09-07',
    params: { employeeCode: 'NV-0007', difference: 500_000 },
  },
];

/** 12/2026 was locked after the import was posted: none of its entries can be cancelled. */
export const payrollImportCancelIssueFixtures: IJournalIssue[] = [
  {
    code: EJournalBlockerCode.PeriodLocked,
    severity: EJournalIssueSeverity.Error,
    entryId: 'je-pi-2026-12-01',
    params: { entryNumber: 'BT-2026-00036', period: '2026-12' },
  },
  {
    code: EJournalBlockerCode.PeriodLocked,
    severity: EJournalIssueSeverity.Error,
    entryId: 'je-pi-2026-12-02',
    params: { entryNumber: 'BT-2026-00037', period: '2026-12' },
  },
];

interface IRefusalFixture {
  status: number;
  body: Pick<IApiErrorResponse, 'code' | 'mentions' | 'details'>;
}

/**
 * Each refusal of the routes as the backend sends it. A test answers the route with it:
 * `HttpResponse.json(body, { status })`.
 */
export const payrollImportRefusalFixtures = {
  /** 8.3: rows of the file are wrong. */
  fileInvalid: {
    status: 422,
    body: { code: EApiErrorCode.PayrollImportFileInvalid, details: payrollFileIssueFixtures },
  },
  /** 8.3: the file is not the template. */
  templateMismatch: {
    status: 422,
    body: {
      code: EApiErrorCode.PayrollImportFileInvalid,
      details: payrollFileTemplateIssueFixtures,
    },
  },
  /** 8.3: 12/2026 has its import already. */
  monthTaken: {
    status: 409,
    body: {
      code: EApiErrorCode.PayrollImportMonthTaken,
      mentions: [payrollImportPostedDetailFixture.id],
    },
  },
  /** 8.3: 02/2027 is after the last month to catch up on. */
  monthOutOfRange: {
    status: 422,
    body: {
      code: EApiErrorCode.PayrollImportMonthOutOfRange,
      mentions: ['2025-07-01', '2026-12-31'],
    },
  },
  /** 8.3: the period of the month is locked. */
  periodLocked: {
    status: 409,
    body: { code: EApiErrorCode.PeriodLocked, mentions: ['2026-09'] },
  },
  /** 8.6: no entry was posted. */
  postBlocked: {
    status: 422,
    body: {
      code: EApiErrorCode.PayrollImportPostBlocked,
      details: payrollImportPostIssueFixtures,
    },
  },
  /** 8.8: no entry was cancelled. */
  cancelBlocked: {
    status: 409,
    body: {
      code: EApiErrorCode.PayrollImportCancelBlocked,
      details: payrollImportCancelIssueFixtures,
    },
  },
  /** 8.6, 8.7, 8.8: someone else acted on the import first. */
  stale: { status: 409, body: { code: EApiErrorCode.PayrollImportStale } },
  /** 8.6, 8.7: the import is posted or cancelled already. */
  notDraft: { status: 409, body: { code: EApiErrorCode.PayrollImportNotDraft } },
  /** 8.8: the import is not posted, or cancelled already. */
  notPosted: { status: 409, body: { code: EApiErrorCode.PayrollImportNotPosted } },
  notFound: { status: 404, body: { code: EApiErrorCode.PayrollImportNotFound } },
} satisfies Record<string, IRefusalFixture>;
