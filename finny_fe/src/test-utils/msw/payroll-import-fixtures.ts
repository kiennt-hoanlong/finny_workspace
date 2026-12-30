import {
  EApiErrorCode,
  ECompanyRole,
  EJournalBlockerCode,
  EJournalEntryStatus,
  EJournalIssueCode,
  EJournalIssueSeverity,
  EJournalLineDimension,
  EPayrollFileIssueCode,
  EPayrollImportAccount,
  EPayrollImportColumn,
  EPayrollImportMarkCode,
  EPayrollImportSkipReason,
  EPayrollImportStatus,
  PAYROLL_IMPORT_ACCOUNT_DEFAULTS,
  PAYROLL_IMPORT_ACCOUNTS,
  PAYROLL_IMPORT_AMOUNT_COLUMNS,
} from '@finny/shared';

import { makeAccount } from '../account';

import type {
  IAccountView,
  IApiErrorResponse,
  ICancelledPayrollImport,
  ICodedRef,
  IJournalIssue,
  IPayrollFileIssue,
  IPayrollImport,
  IPayrollImportDetail,
  IPayrollImportEntry,
  IPayrollImportEntryAmounts,
  IPayrollImportErrorRows,
  IPayrollImportMark,
  IPayrollNumberRange,
  IPostedPayrollImport,
  IUserRef,
  TPayrollColumnTotals,
} from '@finny/shared';

import type { IPaginatedResponse } from '@/lib';

const chiefAccountant: IUserRef = { id: 'u-ktt', name: 'Lê Minh Châu' };
const accountant: IUserRef = { id: 'u-ketoan', name: 'Trần Thị Bình' };

/** Who Mindra pays, in the order of their codes. The one file with a row of NV-0012 has it wrong. */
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

/** What the file says of one employee, as an entry of the import shows it. */
const toEntryAmounts = (amounts: TPayrollColumnTotals): IPayrollImportEntryAmounts => ({
  salary: amounts.salary,
  allowance: amounts.allowance,
  employeeInsurance:
    amounts.employeeSocialInsurance +
    amounts.employeeHealthInsurance +
    amounts.employeeUnemploymentInsurance,
  personalIncomeTax: amounts.personalIncomeTax,
  netPay: amounts.netPay,
});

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
  const columnTotals = payslips.reduce(addAmounts, NO_AMOUNTS);
  return {
    id: `pi-${seed.salaryMonth}`,
    fileName: `bang-luong-${toMonthLabel(seed.salaryMonth).replace('/', '-')}.xlsx`,
    skippedCount: 0,
    entryCount: seed.employeeCount,
    draftCount: seed.status === EPayrollImportStatus.Draft ? seed.employeeCount : 0,
    totalAmount: payslips.reduce((sum, payslip) => sum + sumDebits(payslip), 0),
    payrollMasked: false,
    columnTotals,
    entryTotals: toEntryAmounts(columnTotals),
    skipped: [],
    marks: [],
    postedBy: null,
    postedAt: null,
    cancelledBy: null,
    cancelledAt: null,
    cancelReason: null,
    ...seed,
  };
};

/** What the list and every command answer of an import: not what only its page has. */
export const toPayrollImport = (detail: IPayrollImportDetail): IPayrollImport => ({
  id: detail.id,
  salaryMonth: detail.salaryMonth,
  fileName: detail.fileName,
  createdBy: detail.createdBy,
  createdAt: detail.createdAt,
  employeeCount: detail.employeeCount,
  skippedCount: detail.skippedCount,
  entryCount: detail.entryCount,
  draftCount: detail.draftCount,
  status: detail.status,
  totalAmount: detail.totalAmount,
  payrollMasked: detail.payrollMasked,
  version: detail.version,
});

/**
 * Design 4.16 bước 3: the payroll of 09/2026, just taken in. 16 employees have their draft entry,
 * 2 were left out: one code Mindra has no record of, one row with the month of another file and an
 * account that is not there.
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
      reasons: [
        {
          code: EPayrollImportSkipReason.EmployeeNotFound,
          field: EPayrollImportColumn.EmployeeCode,
        },
      ],
    },
    {
      lineNo: 14,
      employeeCode: 'NV-0012',
      jobTitle: 'Nhân viên kho',
      reasons: [
        {
          code: EPayrollImportSkipReason.MonthMismatch,
          field: EPayrollImportColumn.SalaryMonth,
          params: { salaryMonth: '2026-08', selectedMonth: '2026-09' },
        },
        {
          code: EPayrollImportSkipReason.ExpenseAccountInvalid,
          field: EPayrollImportColumn.ExpenseAccount,
          params: { accountCode: '6429' },
        },
      ],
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

/** Two rows of 11/2026 without a department that will do: the account of the first asks for one. */
const novemberMarks: IPayrollImportMark[] = [
  {
    entryId: 'je-pi-2026-11-03',
    lineNo: 4,
    employeeCode: 'NV-0003',
    code: EPayrollImportMarkCode.DepartmentRequired,
    params: { accountCode: '6421' },
    canDismiss: false,
  },
  {
    entryId: 'je-pi-2026-11-07',
    lineNo: 8,
    employeeCode: 'NV-0007',
    code: EPayrollImportMarkCode.DepartmentInvalid,
    params: { departmentCode: 'KTX' },
    canDismiss: true,
  },
];

/** 11/2026: posted but for the two drafts that wait for their department (UC 4.16, 5a). */
export const payrollImportPartlyPostedDetailFixture = composeDetail({
  salaryMonth: '2026-11',
  createdBy: chiefAccountant,
  createdAt: '2027-01-05T02:45:00.000Z',
  employeeCount: 18,
  draftCount: novemberMarks.length,
  status: EPayrollImportStatus.Posted,
  version: 2,
  marks: novemberMarks,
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

/** Every import Mindra has, newest first, one of each state an import can be in. */
export const payrollImportDetailFixtures: IPayrollImportDetail[] = [
  payrollImportDraftDetailFixture,
  payrollImportPostedDetailFixture,
  payrollImportPartlyPostedDetailFixture,
  payrollImportCancelledDetailFixture,
];

/**
 * 07/2026: every employee of the file was left out, so it has no entry (UC 4.16, 3a). Not in the
 * list above.
 */
export const payrollImportNobodyDetailFixture = composeDetail({
  salaryMonth: '2026-07',
  createdBy: accountant,
  createdAt: '2027-01-07T09:05:00.000Z',
  employeeCount: 0,
  skippedCount: 2,
  status: EPayrollImportStatus.Draft,
  version: 1,
  skipped: [
    {
      lineNo: 2,
      employeeCode: '',
      jobTitle: null,
      reasons: [
        {
          code: EPayrollImportSkipReason.EmployeeCodeMissing,
          field: EPayrollImportColumn.EmployeeCode,
        },
      ],
    },
    {
      lineNo: 3,
      employeeCode: 'NV-0002',
      jobTitle: 'Kế toán viên',
      reasons: [
        {
          code: EPayrollImportSkipReason.NetPayMismatch,
          field: EPayrollImportColumn.NetPay,
          params: { netPay: 19_800_000, expected: 19_780_000 },
        },
      ],
    },
  ],
});

const composePage = <TItem>(items: TItem[]): IPaginatedResponse<TItem> => ({
  items,
  meta: { page: 1, limit: 50, total: items.length, totalPages: items.length > 0 ? 1 : 0 },
});

/** What an upload answers: the import of 09/2026, not posted yet. */
export const payrollImportFixture: IPayrollImport = toPayrollImport(
  payrollImportDraftDetailFixture,
);

export const payrollImportPageFixture = composePage(
  payrollImportDetailFixtures.map(toPayrollImport),
);

export const emptyPayrollImportPageFixture = composePage<IPayrollImport>([]);

const ENTRY_STATUS = {
  [EPayrollImportStatus.Draft]: EJournalEntryStatus.Draft,
  [EPayrollImportStatus.Posted]: EJournalEntryStatus.Posted,
  [EPayrollImportStatus.Cancelled]: EJournalEntryStatus.Cancelled,
} as const satisfies Record<EPayrollImportStatus, EJournalEntryStatus>;

/** The first number of each import, of its entries and of its documents. */
const FIRST_NO: Partial<Record<string, number>> = {
  [payrollImportCancelledDetailFixture.id]: 1,
  [payrollImportPartlyPostedDetailFixture.id]: 18,
  [payrollImportPostedDetailFixture.id]: 36,
  [payrollImportDraftDetailFixture.id]: 54,
};

/** The number of the `nth` entry of the import that was posted, from 0. */
const toNumber = (prefix: 'BT' | 'PKT', { id }: IPayrollImport, nth: number): string =>
  `${prefix}-2026-${String((FIRST_NO[id] ?? 1) + nth).padStart(5, '0')}`;

/** The numbers of `count` entries posted together, once `before` of the import were. */
const toNumberRange = (
  prefix: 'BT' | 'PKT',
  payrollImport: IPayrollImport,
  before: number,
  count: number,
): IPayrollNumberRange => ({
  first: toNumber(prefix, payrollImport, before),
  last: toNumber(prefix, payrollImport, before + count - 1),
});

/** The rows of the file the employees taken in are on: the header is row 1. */
const listTakenRows = ({ employeeCount, skipped }: IPayrollImportDetail): number[] => {
  const leftOut = new Set(skipped.map(({ lineNo }) => lineNo));
  return Array.from({ length: employeeCount + leftOut.size }, (_, index) => index + 2).filter(
    (lineNo) => !leftOut.has(lineNo),
  );
};

/** The last day of the salary month: `2026-09-30`. */
const toPostingDate = (salaryMonth: string): string => {
  const [year, month] = salaryMonth.split('-').map(Number);
  return new Date(Date.UTC(year ?? 0, month ?? 0, 0)).toISOString().slice(0, 10);
};

/**
 * The entries of an import as its status leaves them: one an employee, by employee code. What keeps
 * a draft in a posted import here is its mark.
 */
export const composePayrollImportEntryPage = (
  detail: IPayrollImportDetail,
): IPaginatedResponse<IPayrollImportEntry> => {
  const isMasked = detail.payrollMasked;
  const rows = listTakenRows(detail);
  const marked = new Set(detail.marks.map(({ entryId }) => entryId));
  const entries = payslipsOf(detail).map((payslip, index) => {
    const id = `je-${detail.id}-${String(index + 1).padStart(2, '0')}`;
    const status = marked.has(id) ? EJournalEntryStatus.Draft : ENTRY_STATUS[detail.status];
    return { id, status, payslip, lineNo: rows[index] ?? null };
  });
  const posted = entries.filter(({ status }) => status !== EJournalEntryStatus.Draft);
  return composePage(
    entries.map(({ payslip, ...entry }) => ({
      ...entry,
      entryNumber:
        entry.status === EJournalEntryStatus.Draft
          ? null
          : toNumber(
              'BT',
              detail,
              posted.findIndex(({ id }) => id === entry.id),
            ),
      postingDate: toPostingDate(detail.salaryMonth),
      employee: isMasked ? null : payslip.employee,
      description: `Lương tháng ${toMonthLabel(detail.salaryMonth)}`,
      amounts: isMasked ? null : toEntryAmounts(payslip.amounts),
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
  entryTotals: null,
  payrollMasked: true,
};

export const maskedPayrollImportEntryPageFixture = composePayrollImportEntryPage(
  maskedPayrollImportDetailFixture,
);

/** What posting an import answers when no draft is left: the numbers the drafts it had were given. */
export const toPostedPayrollImport = (detail: IPayrollImportDetail): IPostedPayrollImport => {
  const { entryCount, draftCount } = detail;
  const before = entryCount - draftCount;
  return {
    payrollImport: {
      ...toPayrollImport(detail),
      status: EPayrollImportStatus.Posted,
      draftCount: 0,
      version: detail.version + 1,
    },
    postedCount: draftCount,
    entryNumbers: toNumberRange('BT', detail, before, draftCount),
    documentNumbers: toNumberRange('PKT', detail, before, draftCount),
    issues: [],
  };
};

/** What cancelling an import answers: the drafts left with it are deleted. */
export const toCancelledPayrollImport = (detail: IPayrollImportDetail): ICancelledPayrollImport => {
  const cancelledCount = detail.entryCount - detail.draftCount;
  return {
    ...toPayrollImport(detail),
    status: EPayrollImportStatus.Cancelled,
    entryCount: cancelledCount,
    draftCount: 0,
    version: detail.version + 1,
    cancelledCount,
  };
};

/** Design 4.16 bước 7: 09/2026 posted, BT-2026-00054 to BT-2026-00069. */
export const postedPayrollImportFixture = toPostedPayrollImport(payrollImportDraftDetailFixture);

/** 12/2026 once cancelled. */
export const cancelledPayrollImportFixture = toCancelledPayrollImport(
  payrollImportPostedDetailFixture,
);

/** What the template and an uploaded file are answered with: the handlers send no real workbook. */
export const payrollImportTemplateFixture = 'xlsx: mau-bang-luong-nhap-bu';
export const payrollImportFileFixture = 'xlsx: bang-luong-09-2026';

/** 2a: the file is not the template, two of its columns are not there. */
export const payrollFileIssueFixture: IPayrollFileIssue = {
  code: EPayrollFileIssueCode.ColumnsMissing,
  params: { columns: ['Mã nhân viên', 'Thực lĩnh'] },
};

/** What keeps two drafts of 09/2026 from being posted: their department, on each line of cost. */
export const payrollImportPostIssueFixtures: IJournalIssue[] = [
  ...[1, 2].map((lineNo) => ({
    code: EJournalIssueCode.LineDimensionRequired,
    severity: EJournalIssueSeverity.Error,
    entryId: 'je-pi-2026-09-03',
    lineNo,
    field: 'departmentId',
    params: {
      dimension: EJournalLineDimension.Department,
      accountCode: '6421',
      employeeCode: 'NV-0003',
      fileLineNo: 4,
    },
  })),
  {
    code: EJournalIssueCode.LineReferenceInactive,
    severity: EJournalIssueSeverity.Error,
    entryId: 'je-pi-2026-09-07',
    lineNo: 1,
    field: 'departmentId',
    params: { reference: 'KTX', employeeCode: 'NV-0007', fileLineNo: 8 },
  },
];

/** 5a: 14 drafts of 09/2026 are posted, the two of the issues above are not. */
export const partlyPostedPayrollImportFixture: IPostedPayrollImport = {
  payrollImport: {
    ...toPayrollImport(payrollImportDraftDetailFixture),
    status: EPayrollImportStatus.Posted,
    draftCount: 2,
    version: payrollImportDraftDetailFixture.version + 1,
  },
  postedCount: 14,
  entryNumbers: toNumberRange('BT', payrollImportDraftDetailFixture, 0, 14),
  documentNumbers: toNumberRange('PKT', payrollImportDraftDetailFixture, 0, 14),
  issues: payrollImportPostIssueFixtures,
};

/** 7c: a period is told once, whatever the number of the entries of the import that are in it. */
export const payrollImportLockedPeriodIssueFixtures: IJournalIssue[] = [
  {
    code: EJournalBlockerCode.PeriodLocked,
    severity: EJournalIssueSeverity.Error,
    params: { period: '2026-12' },
  },
];

/** Anything else that keeps an import from being cancelled is told with its entry. */
export const payrollImportCancelIssueFixtures: IJournalIssue[] = [
  {
    code: EJournalBlockerCode.HasSourceDocument,
    severity: EJournalIssueSeverity.Error,
    entryId: 'je-pi-2026-12-01',
    params: { entryNumber: 'BT-2026-00036' },
  },
  {
    code: EJournalBlockerCode.HasSourceDocument,
    severity: EJournalIssueSeverity.Error,
    entryId: 'je-pi-2026-12-02',
    params: { entryNumber: 'BT-2026-00037' },
  },
];

/** The rows of the file of 09/2026 that were left out, as the file has them. */
export const payrollImportErrorRowsFixture: IPayrollImportErrorRows = {
  fileName: payrollImportDraftDetailFixture.fileName,
  rows: payrollImportDraftDetailFixture.skipped.map(({ lineNo, employeeCode, reasons }) => ({
    lineNo,
    cells: {
      employeeCode,
      salaryMonth: '08/2026',
      salary: 10_000_000,
      allowance: 1_000_000,
      employeeSocialInsurance: 800_000,
      employeeHealthInsurance: 150_000,
      employeeUnemploymentInsurance: 100_000,
      personalIncomeTax: null,
      netPay: 9_950_000,
      expenseAccount: '6429',
      companySocialInsurance: 1_750_000,
      companyHealthInsurance: 300_000,
      companyUnemploymentInsurance: 100_000,
      unionFee: 200_000,
      advanceDeduction: null,
      otherDeduction: null,
      department: 'KT',
    },
    reasons,
  })),
};

const ACCOUNT_NAMES: Record<EPayrollImportAccount, string> = {
  [EPayrollImportAccount.Payable]: 'Phải trả công nhân viên',
  [EPayrollImportAccount.SocialInsurance]: 'Bảo hiểm xã hội',
  [EPayrollImportAccount.HealthInsurance]: 'Bảo hiểm y tế',
  [EPayrollImportAccount.UnemploymentInsurance]: 'Bảo hiểm thất nghiệp',
  [EPayrollImportAccount.UnionFee]: 'Kinh phí công đoàn',
  [EPayrollImportAccount.IncomeTax]: 'Thuế thu nhập cá nhân',
  [EPayrollImportAccount.Advance]: 'Tạm ứng',
  [EPayrollImportAccount.OtherReceivable]: 'Phải thu khác',
};

/** What the dialog sends of "Tám ô tài khoản" when none of them is changed. */
export const payrollAccountIdFixtures: Record<EPayrollImportAccount, string> = {
  [EPayrollImportAccount.Payable]: 'acc-3341',
  [EPayrollImportAccount.SocialInsurance]: 'acc-3383',
  [EPayrollImportAccount.HealthInsurance]: 'acc-3384',
  [EPayrollImportAccount.UnemploymentInsurance]: 'acc-3386',
  [EPayrollImportAccount.UnionFee]: 'acc-3382',
  [EPayrollImportAccount.IncomeTax]: 'acc-3335',
  [EPayrollImportAccount.Advance]: 'acc-141',
  [EPayrollImportAccount.OtherReceivable]: 'acc-1388',
};

/**
 * The accounts these boxes are filled in from. No handler serves them: a test that opens the dialog
 * does.
 */
export const payrollAccountFixtures: IAccountView[] = PAYROLL_IMPORT_ACCOUNTS.map((box) =>
  makeAccount({
    id: payrollAccountIdFixtures[box],
    code: PAYROLL_IMPORT_ACCOUNT_DEFAULTS[box],
    name: ACCOUNT_NAMES[box],
  }),
);

interface IRefusalFixture {
  status: number;
  body: Pick<IApiErrorResponse, 'code' | 'mentions' | 'details' | 'fieldErrors'>;
}

/**
 * Each refusal of the routes as the backend sends it. A test answers the route with it:
 * `HttpResponse.json(body, { status })`.
 */
export const payrollImportRefusalFixtures = {
  /** 8.3: the file is not the template. */
  fileInvalid: {
    status: 422,
    body: { code: EApiErrorCode.PayrollImportFileInvalid, details: [payrollFileIssueFixture] },
  },
  /** 8.3: not an Excel file, whatever its name says. */
  fileUnreadable: { status: 400, body: { code: EApiErrorCode.UploadFileInvalid, mentions: [] } },
  /** 8.3: sound workbooks, which Finny cannot read. */
  fileOfAnotherProgram: {
    status: 400,
    body: { code: EApiErrorCode.UploadWorkbookUnreadable, mentions: [] },
  },
  fileTooHeavy: { status: 400, body: { code: EApiErrorCode.UploadWorkbookTooHeavy, mentions: [] } },
  fileLocked: { status: 400, body: { code: EApiErrorCode.UploadWorkbookLocked, mentions: [] } },
  fileTypeNotAllowed: {
    status: 400,
    body: { code: EApiErrorCode.UploadFileTypeNotAllowed, mentions: ['bang-luong.pdf'] },
  },
  fileTooLarge: { status: 413, body: { code: EApiErrorCode.UploadFileTooLarge, mentions: [] } },
  /** 8.3: two boxes stopped or divided since the dialog opened, one left out. */
  accountsRefused: {
    status: 400,
    body: {
      code: EApiErrorCode.FieldsRejected,
      fieldErrors: [
        {
          field: EPayrollImportAccount.Payable,
          code: EApiErrorCode.PayrollImportAccountUnusable,
          mentions: ['3341'],
        },
        {
          field: EPayrollImportAccount.SocialInsurance,
          code: EApiErrorCode.PayrollImportAccountUnusable,
          mentions: ['3383', '33831'],
        },
        {
          field: EPayrollImportAccount.Advance,
          code: EApiErrorCode.FieldRequired,
          mentions: [],
        },
      ],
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
  /** 8.3: no fiscal year of the company has 09/2026. */
  monthWithoutPeriod: {
    status: 422,
    body: { code: EApiErrorCode.PayrollImportMonthWithoutPeriod, mentions: ['2026-09'] },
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
  /** 8.8: no entry was cancelled, their period is locked. */
  cancelPeriodLocked: {
    status: 409,
    body: {
      code: EApiErrorCode.PayrollImportCancelBlocked,
      details: payrollImportLockedPeriodIssueFixtures,
    },
  },
  /** 8.8: no entry was cancelled, two of them cannot be. */
  cancelBlocked: {
    status: 409,
    body: {
      code: EApiErrorCode.PayrollImportCancelBlocked,
      details: payrollImportCancelIssueFixtures,
    },
  },
  /** 8.6, 8.7, 8.8: someone else acted on the import first. */
  stale: { status: 409, body: { code: EApiErrorCode.PayrollImportStale } },
  /** 8.6 to 8.8: 09/2026 was deleted since it was read. */
  removed: {
    status: 409,
    body: {
      code: EApiErrorCode.PayrollImportRemoved,
      mentions: [
        '2026-09',
        chiefAccountant.name,
        ECompanyRole.ChiefAccountant,
        '2027-01-12T03:05:00.000Z',
      ],
    },
  },
  /** 8.6, 8.7: the import has no draft left, or is cancelled. */
  notDraft: { status: 409, body: { code: EApiErrorCode.PayrollImportNotDraft } },
  /** 8.8: the import is not posted, or cancelled already. */
  notPosted: { status: 409, body: { code: EApiErrorCode.PayrollImportNotPosted } },
  notFound: { status: 404, body: { code: EApiErrorCode.PayrollImportNotFound } },
} satisfies Record<string, IRefusalFixture>;
