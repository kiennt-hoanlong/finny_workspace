import {
  COMPANY_CURRENCY,
  EAccountingRegime,
  ECompanyRole,
  ECompanyStatus,
  EDepartmentStatus,
  EPartnerCodeChangeSkipReason,
  EPartnerCodeChangeStatus,
  EPartnerCodeChangeStepStatus,
  EPartnerDuplicateSignal,
  EPartnerImportAccountFault,
  EPartnerImportColumn,
  EPartnerImportRowReason,
  EPartnerImportRowResult,
  EPartnerImportSource,
  EPartnerImportStatus,
  EPartnerKind,
  EPartnerSource,
  EPartnerStatus,
  ERecordHistoryChange,
  ERecordHistoryField,
  ESessionDevice,
  EUserAccountStatus,
  EUserRole,
} from '@finny/shared';

import type {
  IBank,
  ICodedRef,
  ICompanyCreateOptions,
  ICompanyDetail,
  ICompanyEditOptions,
  ICompanyListActions,
  ICompanyListItem,
  ICreatedUser,
  IDepartmentFormOptions,
  IDepartmentTree,
  IDepartmentTreeRow,
  IMyProfile,
  IPartner,
  IPartnerBankAccount,
  IPartnerCodeChange,
  IPartnerCodeChangePreview,
  IPartnerCodeChangeStep,
  IPartnerCompanySetting,
  IPartnerDuplicateSuggestion,
  IPartnerExportRow,
  IPartnerGroup,
  IPartnerImport,
  IPartnerImportPendingRow,
  IPartnerImportRow,
  IPartnerListItem,
  IPartnerRevealedNumbers,
  IRecordHistoryEntry,
  ITemporaryPasswordIssue,
  IUserDetail,
  IUserListFilters,
  IUserListItem,
  IUserLockResult,
  IWorkingCompany,
} from '@finny/shared';

import type { TAuthUser } from '@/features/auth';
import type { IPaginatedResponse } from '@/lib';

export const partnerGroupFixture: IPartnerGroup = {
  // An id of the API: the list drops any other from its address.
  id: '5e0c1f6a-2f0b-4a53-9d55-7a1f0c9be001',
  code: 'VPP',
  name: 'Office supplies',
  isActive: true,
  partnerCount: 1,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

/** No partner in it: the only kind of group that can be deleted (QT-35 b). */
export const emptyPartnerGroupFixture: IPartnerGroup = {
  ...partnerGroupFixture,
  id: '5e0c1f6a-2f0b-4a53-9d55-7a1f0c9be002',
  code: 'VT',
  name: 'Building materials',
  partnerCount: 0,
};

export const partnerGroupPageFixture: IPaginatedResponse<IPartnerGroup> = {
  items: [partnerGroupFixture, emptyPartnerGroupFixture],
  meta: { page: 1, limit: 100, total: 2, totalPages: 1 },
};

/** A supplier in one group: the shape `GET /partners/:id` answers with. */
export const partnerFixture: IPartner = {
  id: 'pt-1',
  code: 'NCC0001',
  name: 'An Phat Paper Co., Ltd',
  shortName: null,
  aliases: [],
  kind: EPartnerKind.Organization,
  isCustomer: false,
  isSupplier: true,
  isForeign: false,
  taxCode: '0101234567',
  identityNo: null,
  otherIdentityNos: [],
  address: null,
  phone: null,
  email: null,
  contactName: null,
  receivableCreditDays: null,
  payableCreditDays: null,
  note: null,
  status: EPartnerStatus.Active,
  source: EPartnerSource.Manual,
  internalCompany: null,
  mergedInto: null,
  groups: [{ id: partnerGroupFixture.id, code: partnerGroupFixture.code, name: 'Office supplies' }],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

export const partnerPageFixture: IPaginatedResponse<IPartnerListItem> = {
  items: [
    { ...partnerFixture, searchMatches: [] },
    {
      ...partnerFixture,
      id: 'pt-2',
      code: 'KH0001',
      name: 'Binh Minh Trading',
      isCustomer: true,
      isSupplier: false,
      taxCode: null,
      groups: [],
      searchMatches: [],
    },
  ],
  meta: { page: 1, limit: 20, total: 2, totalPages: 1 },
};

/** One of our companies, as `GET /internal-companies` lists it. */
export const internalCompanyFixture: ICodedRef = {
  id: 'co-mindra',
  code: 'MINDRA',
  name: 'Mindra Co., Ltd',
};

export const bankFixture: IBank = {
  id: 'bk-1',
  code: 'VCB',
  name: 'Ngân hàng TMCP Ngoại Thương Việt Nam',
  shortName: 'Vietcombank',
  swiftCode: 'BFTVVNVX',
};

/** The default account of `partnerFixture`, as `GET /partners/:id/bank-accounts` lists it. */
export const partnerBankAccountFixture: IPartnerBankAccount = {
  id: 'pba-1',
  bank: bankFixture,
  foreignBank: null,
  accountNo: '0011004567890',
  accountHolder: 'An Phat Paper Co., Ltd',
  branch: null,
  isDefault: true,
  isActive: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

/**
 * The import of the worked example (FIN-03 examples-and-nfr, section 5): a file of 5 rows uploaded
 * on 05/01/2027 at 09:00 in Vietnam. Row 1 is given DT00126, row 2 keeps DT00127, row 3 has no
 * name, row 4 has the code of DT00125, row 5 waits for a choice beside DT00125.
 */
export const partnerImportFixture: IPartnerImport = {
  id: 'pi-1',
  source: EPartnerImportSource.Excel,
  fileName: 'DanhBaDoiTac-MISA.xlsx',
  externalSystem: null,
  createdAt: '2027-01-05T02:00:00.000Z',
  createdBy: { id: 'u-1', name: 'Kế toán trưởng' },
  status: EPartnerImportStatus.Completed,
  totalRows: 5,
  lastRowNumber: 5,
  importedCount: 2,
  errorCount: 1,
  skippedCount: 1,
  pendingCount: 1,
  failedAtRowNumber: null,
  hasSourceFile: false,
};

/** UC 4.6 3a: an import of 8 rows that stopped at row 3; two empty rows put the last at 10. */
export const partnerImportFailedFixture: IPartnerImport = {
  ...partnerImportFixture,
  id: 'pi-2',
  fileName: 'DanhBa-bo-sung-2028.xlsx',
  createdAt: '2027-01-06T03:30:00.000Z',
  status: EPartnerImportStatus.Failed,
  totalRows: 8,
  lastRowNumber: 10,
  importedCount: 2,
  errorCount: 0,
  skippedCount: 0,
  pendingCount: 0,
  failedAtRowNumber: 3,
};

export const partnerImportPageFixture: IPaginatedResponse<IPartnerImport> = {
  items: [partnerImportFixture],
  meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
};

/** Row 1 of the example: no code in the file, so the partner was given DT00126. */
export const partnerImportAssignedRowFixture: IPartnerImportRow = {
  id: 'pir-1',
  importId: partnerImportFixture.id,
  rowNumber: 1,
  result: EPartnerImportRowResult.Imported,
  reason: null,
  cells: {
    [EPartnerImportColumn.Name]: 'Công ty CP In Hoa Sen',
    [EPartnerImportColumn.Kind]: 'Tổ chức',
    [EPartnerImportColumn.TaxCode]: '0108765432',
    [EPartnerImportColumn.IsCustomer]: 'Có',
  },
  partner: { id: 'pt-126', code: 'DT00126', name: 'Công ty CP In Hoa Sen' },
  isCodeAssigned: true,
  accountNote: null,
  suggestions: [],
};

/** Row 6 of the example of QT-28 d: its bank is not in the catalog, so it has no account. */
export const partnerImportAccountNoteRowFixture: IPartnerImportRow = {
  id: 'pir-6',
  importId: partnerImportFixture.id,
  rowNumber: 6,
  result: EPartnerImportRowResult.Imported,
  reason: null,
  cells: {
    [EPartnerImportColumn.Code]: 'NCC-09',
    [EPartnerImportColumn.Name]: 'Công ty TNHH Thiết bị An Phú',
    [EPartnerImportColumn.Kind]: 'Tổ chức',
    [EPartnerImportColumn.IsSupplier]: 'Có',
    [EPartnerImportColumn.BankShortName]: 'ABCBANK',
    [EPartnerImportColumn.BankAccountNo]: '19039999',
    [EPartnerImportColumn.BankAccountHolder]: 'CONG TY TNHH THIET BI AN PHU',
  },
  partner: { id: 'pt-209', code: 'NCC-09', name: 'Công ty TNHH Thiết bị An Phú' },
  isCodeAssigned: false,
  accountNote: {
    fault: EPartnerImportAccountFault.BankNotFound,
    column: EPartnerImportColumn.BankShortName,
  },
  suggestions: [],
};

/** Row 3 of the example: the name is missing. */
export const partnerImportErrorRowFixture: IPartnerImportRow = {
  id: 'pir-3',
  importId: partnerImportFixture.id,
  rowNumber: 3,
  result: EPartnerImportRowResult.Error,
  reason: {
    code: EPartnerImportRowReason.Required,
    column: EPartnerImportColumn.Name,
    value: null,
  },
  cells: {
    [EPartnerImportColumn.Code]: 'DT00128',
    [EPartnerImportColumn.Kind]: 'Tổ chức',
    [EPartnerImportColumn.IsSupplier]: 'Có',
  },
  partner: null,
  isCodeAssigned: false,
  accountNote: null,
  suggestions: [],
};

/** Row 4 of the example: DT00125 is already in the directory. */
export const partnerImportSkippedRowFixture: IPartnerImportRow = {
  ...partnerImportErrorRowFixture,
  id: 'pir-4',
  rowNumber: 4,
  result: EPartnerImportRowResult.Skipped,
  reason: { code: EPartnerImportRowReason.CodeExists, column: null, value: null },
  cells: {
    [EPartnerImportColumn.Code]: 'DT00125',
    [EPartnerImportColumn.Name]: 'Minh An',
    [EPartnerImportColumn.Kind]: 'Tổ chức',
    [EPartnerImportColumn.IsSupplier]: 'Có',
  },
};

/** Row 5 of the example: the tax code of DT00125, and a name close to its name. */
/** "Có phải là …?" for "Cty Minh An" with the tax code of DT00125 (QT-21 d). */
export const partnerDuplicateSuggestionFixtures: IPartnerDuplicateSuggestion[] = [
  {
    partner: {
      id: 'pt-125',
      code: 'DT00125',
      name: 'Công ty TNHH Vật tư Minh An',
      taxCode: '0101234567',
      address: '12 Láng Hạ, Đống Đa, Hà Nội',
      status: EPartnerStatus.Active,
      isInternal: false,
    },
    signals: [EPartnerDuplicateSignal.TaxCode, EPartnerDuplicateSignal.SimilarName],
    matchedMerged: null,
  },
];

export const partnerImportPendingRowFixture: IPartnerImportRow = {
  ...partnerImportErrorRowFixture,
  id: 'pir-5',
  rowNumber: 5,
  result: EPartnerImportRowResult.Pending,
  reason: { code: EPartnerImportRowReason.DuplicateSuggested, column: null, value: null },
  cells: {
    [EPartnerImportColumn.Code]: 'DT00131',
    [EPartnerImportColumn.Name]: 'Cty Minh An',
    [EPartnerImportColumn.Kind]: 'Tổ chức',
    [EPartnerImportColumn.TaxCode]: '0101234567',
    [EPartnerImportColumn.IsSupplier]: 'Có',
  },
  suggestions: partnerDuplicateSuggestionFixtures,
};

/** What `GET /partner-imports/:id/rows` lists of the example: rows 3, 4 and 5. */
export const partnerImportRowPageFixture: IPaginatedResponse<IPartnerImportRow> = {
  items: [
    partnerImportErrorRowFixture,
    partnerImportSkippedRowFixture,
    partnerImportPendingRowFixture,
  ],
  meta: { page: 1, limit: 20, total: 3, totalPages: 1 },
};

export const partnerImportAssignedCodePageFixture: IPaginatedResponse<IPartnerImportRow> = {
  items: [partnerImportAssignedRowFixture],
  meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
};

export const partnerImportAccountNotePageFixture: IPaginatedResponse<IPartnerImportRow> = {
  items: [partnerImportAccountNoteRowFixture],
  meta: { page: 1, limit: 100, total: 1, totalPages: 1 },
};

/** The "Dòng chờ chọn" tab after the example's import. */
export const partnerImportPendingRowPageFixture: IPaginatedResponse<IPartnerImportPendingRow> = {
  items: [
    {
      ...partnerImportPendingRowFixture,
      import: {
        id: partnerImportFixture.id,
        source: partnerImportFixture.source,
        fileName: partnerImportFixture.fileName,
        externalSystem: null,
        createdAt: partnerImportFixture.createdAt,
      },
      takenCode: null,
    },
  ],
  meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
};

export const hoanLongFixture: IWorkingCompany = {
  id: 'c-1',
  code: 'HL',
  name: 'Hoàn Long',
  shortName: null,
  isActive: true,
};

export const mindraFixture: IWorkingCompany = {
  id: 'c-2',
  code: 'MDR',
  name: 'Mindra',
  shortName: null,
  isActive: true,
};

export const sessionUserFixture: TAuthUser = {
  id: 'u-1',
  name: 'Demo User',
  email: 'demo@example.com',
  role: EUserRole.User,
  activeCompany: hoanLongFixture,
  mustChangePassword: false,
  permissions: [],
  rootPermissions: [],
  isAdministrator: false,
  isActiveDirector: false,
  hasResigned: false,
};

const hoanLongRef: ICodedRef = {
  id: hoanLongFixture.id,
  code: hoanLongFixture.code,
  name: hoanLongFixture.name,
};

const chiefAccountantUserRef = { id: 'u-2', name: 'Trần Thị Hạnh' };
const ceoUserRef = { id: 'u-3', name: 'Nguyễn Văn Long' };

/** A step of a Hoàn Long request, nobody having decided it. */
const codeChangeStep: Omit<IPartnerCodeChangeStep, 'role' | 'status'> = {
  company: hoanLongRef,
  skipReason: null,
  decidedBy: null,
  decidedAt: null,
  rejectReason: null,
};

const chiefAccountantSkippedStep: IPartnerCodeChangeStep = {
  ...codeChangeStep,
  role: ECompanyRole.ChiefAccountant,
  status: EPartnerCodeChangeStepStatus.Skipped,
  skipReason: EPartnerCodeChangeSkipReason.SubmitterHoldsRole,
};

const closedViewer: IPartnerCodeChange['viewer'] = {
  canWithdraw: false,
  decidableRole: null,
  isKeptOffCeoStep: false,
};

/**
 * Design 4.10 steps 2 and 3: the chief accountant sent it at Hoàn Long, so only the CEO approves.
 * Seen by its sender, the session user. The partner is the one the import above gave DT00126.
 */
export const partnerCodeChangeFixture: IPartnerCodeChange = {
  id: 'pcc-1',
  partner: { id: 'pt-126', code: 'DT00126', name: 'Công ty CP In Hoa Sen' },
  oldCode: 'DT00126',
  newCode: 'DT00200',
  reason: 'Thống nhất mã với hợp đồng khung năm 2027',
  status: EPartnerCodeChangeStatus.Pending,
  // A request names its company without the short name of the working company.
  company: { id: hoanLongFixture.id, code: 'HL', name: 'Hoàn Long', isActive: true },
  submittedBy: { id: sessionUserFixture.id, name: sessionUserFixture.name },
  submitterRoles: [ECompanyRole.ChiefAccountant],
  submittedAt: '2027-01-15T02:00:00.000Z',
  closedAt: null,
  steps: [
    chiefAccountantSkippedStep,
    { ...codeChangeStep, role: ECompanyRole.Ceo, status: EPartnerCodeChangeStepStatus.Waiting },
  ],
  mergedInto: null,
  isPartnerDeleted: false,
  misaCompanies: [],
  viewer: { ...closedViewer, canWithdraw: true },
};

/** UC 4.10 check 2: an accountant sent it, and it waits for the chief accountant, who sees it. */
export const partnerCodeChangeAtChiefAccountantFixture: IPartnerCodeChange = {
  ...partnerCodeChangeFixture,
  id: 'pcc-2',
  partner: { id: 'pt-127', code: 'DT00127', name: 'Công ty TNHH Văn phòng phẩm Sao Mai' },
  oldCode: 'DT00127',
  newCode: 'DT00210',
  reason: 'Đổi sang mã nhà cung cấp chiến lược',
  submittedBy: { id: 'u-4', name: 'Lê Minh Châu' },
  submitterRoles: [ECompanyRole.Accountant],
  steps: [
    {
      ...codeChangeStep,
      role: ECompanyRole.ChiefAccountant,
      status: EPartnerCodeChangeStepStatus.Waiting,
    },
    { ...codeChangeStep, role: ECompanyRole.Ceo, status: EPartnerCodeChangeStepStatus.Upcoming },
  ],
  viewer: { ...closedViewer, decidableRole: ECompanyRole.ChiefAccountant },
};

/** Design 4.10 step 5: the CEO approved, the partner carries DT00200 and MISA must follow. */
export const partnerCodeChangeApprovedFixture: IPartnerCodeChange = {
  ...partnerCodeChangeFixture,
  id: 'pcc-3',
  partner: { ...partnerCodeChangeFixture.partner, code: 'DT00200' },
  status: EPartnerCodeChangeStatus.Approved,
  closedAt: '2027-01-16T03:30:00.000Z',
  steps: [
    chiefAccountantSkippedStep,
    {
      ...codeChangeStep,
      role: ECompanyRole.Ceo,
      status: EPartnerCodeChangeStepStatus.Approved,
      decidedBy: ceoUserRef,
      decidedAt: '2027-01-16T03:30:00.000Z',
    },
  ],
  misaCompanies: [hoanLongRef],
  viewer: closedViewer,
};

/** Rejected at the chief accountant's step, so the CEO's step was never reached. */
export const partnerCodeChangeRejectedFixture: IPartnerCodeChange = {
  ...partnerCodeChangeAtChiefAccountantFixture,
  id: 'pcc-4',
  status: EPartnerCodeChangeStatus.Rejected,
  closedAt: '2027-01-16T01:15:00.000Z',
  steps: [
    {
      ...codeChangeStep,
      role: ECompanyRole.ChiefAccountant,
      status: EPartnerCodeChangeStepStatus.Rejected,
      decidedBy: chiefAccountantUserRef,
      decidedAt: '2027-01-16T01:15:00.000Z',
      rejectReason: 'Mã DT00210 đã dành cho nhóm khách hàng xuất khẩu',
    },
    { ...codeChangeStep, role: ECompanyRole.Ceo, status: EPartnerCodeChangeStepStatus.Undecided },
  ],
  viewer: closedViewer,
};

/** UC 4.10 3d: its sender took it back while the CEO's step waited. */
export const partnerCodeChangeWithdrawnFixture: IPartnerCodeChange = {
  ...partnerCodeChangeFixture,
  id: 'pcc-5',
  status: EPartnerCodeChangeStatus.Withdrawn,
  closedAt: '2027-01-15T08:00:00.000Z',
  steps: [
    chiefAccountantSkippedStep,
    { ...codeChangeStep, role: ECompanyRole.Ceo, status: EPartnerCodeChangeStepStatus.Undecided },
  ],
  viewer: closedViewer,
};

/** QT-13.6 a: rejected with nobody rejecting, because the partner was merged into DT00125. */
export const partnerCodeChangeMergedFixture: IPartnerCodeChange = {
  ...partnerCodeChangeAtChiefAccountantFixture,
  id: 'pcc-6',
  status: EPartnerCodeChangeStatus.Rejected,
  closedAt: '2027-01-17T04:00:00.000Z',
  steps: [
    {
      ...codeChangeStep,
      role: ECompanyRole.ChiefAccountant,
      status: EPartnerCodeChangeStepStatus.Undecided,
    },
    { ...codeChangeStep, role: ECompanyRole.Ceo, status: EPartnerCodeChangeStepStatus.Undecided },
  ],
  mergedInto: { id: 'pt-125', code: 'DT00125', name: 'Công ty TNHH Vật tư Minh An' },
  viewer: closedViewer,
};

/** What `GET /partner-code-changes/:id` finds by id. */
export const partnerCodeChangeFixtures: IPartnerCodeChange[] = [
  partnerCodeChangeFixture,
  partnerCodeChangeAtChiefAccountantFixture,
  partnerCodeChangeApprovedFixture,
  partnerCodeChangeRejectedFixture,
  partnerCodeChangeWithdrawnFixture,
  partnerCodeChangeMergedFixture,
];

/** Design 4.10 step 1: the chief accountant sends at Hoàn Long, so only the CEO would approve. */
export const partnerCodeChangePreviewFixture: IPartnerCodeChangePreview = {
  company: hoanLongFixture,
  steps: [
    {
      role: ECompanyRole.ChiefAccountant,
      company: hoanLongRef,
      skipReason: EPartnerCodeChangeSkipReason.SubmitterHoldsRole,
    },
    { role: ECompanyRole.Ceo, company: hoanLongRef, skipReason: null },
  ],
};

/** Someone holding neither role sends: both steps would run. */
export const partnerCodeChangeFullPreviewFixture: IPartnerCodeChangePreview = {
  company: hoanLongFixture,
  steps: [
    { role: ECompanyRole.ChiefAccountant, company: hoanLongRef, skipReason: null },
    { role: ECompanyRole.Ceo, company: hoanLongRef, skipReason: null },
  ],
};

/** A department head at Mindra with two roles there, signed in on a computer and a phone. */
export const myProfileFixture: IMyProfile = {
  email: 'qc@mindra.vn',
  name: 'QC Lead',
  phone: '0912 000 111',
  defaultCompanyId: mindraFixture.id,
  selectableCompanies: [hoanLongFixture, mindraFixture],
  previousLoginAt: '2027-01-08T10:42:00.000Z',
  employments: [
    {
      companyId: mindraFixture.id,
      companyName: 'Mindra',
      departmentName: 'QC',
      jobTitle: 'QC Lead',
      headOf: ['QC', 'Lab'],
      resignationDate: null,
    },
  ],
  personalData: [
    {
      employeeId: 'emp-12',
      employeeCode: 'NV012',
      companyId: mindraFixture.id,
      companyName: 'Mindra',
      isCompanyActive: true,
      payrollAccount: {
        bank: { id: 'bank-vcb', code: 'VCB', name: 'Vietcombank' },
        accountNo: '*********6543',
        holder: 'DANG THU TRANG',
      },
      citizenId: '********2345',
      personalTaxCode: '******4271',
      socialInsuranceNo: null,
      pendingRequest: null,
      lastRejectedRequest: null,
      canSubmitPayrollRequest: true,
    },
  ],
  roles: [
    {
      companyId: mindraFixture.id,
      companyName: 'Mindra',
      role: ECompanyRole.Manager,
      roleName: 'Manager',
    },
    {
      companyId: hoanLongFixture.id,
      companyName: 'Hoàn Long',
      role: ECompanyRole.ReportViewer,
      roleName: 'Report viewer',
    },
  ],
  custodianOf: [],
  sessions: [
    {
      id: 's-1',
      device: ESessionDevice.Computer,
      browser: 'Chrome',
      ip: '113.190.25.14',
      startedAt: '2027-01-11T01:30:00.000Z',
      endsBy: '2027-01-11T13:30:00.000Z',
      isCurrent: true,
    },
    {
      id: 's-2',
      device: ESessionDevice.Phone,
      browser: null,
      ip: '113.190.25.14',
      startedAt: '2027-01-11T01:40:00.000Z',
      endsBy: '2027-01-11T13:40:00.000Z',
      isCurrent: false,
    },
  ],
};

/** The QC lead as the user list of Mindra shows them. */
export const userListItemFixture: IUserListItem = {
  id: 'u-qc',
  name: 'Trưởng bộ phận QC',
  email: 'qc@mindra.vn',
  departmentName: 'Bộ phận QC',
  roles: [
    { role: ECompanyRole.Manager, roleName: 'Quản lý' },
    { role: ECompanyRole.Requester, roleName: 'Người lập phiếu' },
  ],
  lastLoginAt: '2027-01-12T01:02:00.000Z',
  temporaryPasswordUntil: null,
  status: EUserAccountStatus.Active,
};

export const userPageFixture: IPaginatedResponse<IUserListItem> = {
  items: [
    userListItemFixture,
    {
      id: 'u-new',
      name: 'Thành Be',
      email: 'thanhbe@hoanlong.vn',
      departmentName: null,
      roles: [],
      lastLoginAt: null,
      temporaryPasswordUntil: null,
      status: EUserAccountStatus.Locked,
    },
  ],
  meta: { page: 1, limit: 50, total: 2, totalPages: 1 },
};

export const userFiltersFixture: IUserListFilters = {
  departments: [{ id: 'd-qc', name: 'Bộ phận QC' }],
  roles: [
    { role: ECompanyRole.Manager, roleName: 'Quản lý' },
    { role: ECompanyRole.CompanyAdmin, roleName: 'Quản trị' },
  ],
};

/** The QC lead as an administrator of Mindra sees them: active, two open sessions. */
export const userDetailFixture: IUserDetail = {
  id: userListItemFixture.id,
  email: userListItemFixture.email,
  name: userListItemFixture.name,
  phone: '0912 345 678',
  defaultCompanyId: mindraFixture.id,
  selectableCompanies: [mindraFixture],
  status: EUserAccountStatus.Active,
  lockedAt: null,
  lastLoginAt: userListItemFixture.lastLoginAt,
  departmentName: 'Bộ phận QC',
  jobTitle: 'Trưởng bộ phận QC',
  temporaryLocks: [],
  resignations: [],
  updatedAt: '2027-01-05T02:00:00.000Z',
  isSelf: false,
  openSessionCount: 2,
  roles: [
    {
      companyId: mindraFixture.id,
      companyName: 'Mindra',
      role: ECompanyRole.Manager,
      roleName: 'Quản lý',
    },
  ],
  actions: {
    canEdit: true,
    canChangeEmail: true,
    canReissuePassword: true,
    canLock: true,
    canUnlock: false,
    isUnlockByDocumentOnly: false,
    canRemoveTempLock: false,
    canEmergencyLock: false,
    canEndSessions: false,
  },
  isReportViewerWithoutEmployee: false,
  lockBlockers: [],
  lastAdministratorOf: [],
};

export const temporaryPasswordIssueFixture: ITemporaryPasswordIssue = {
  email: userDetailFixture.email,
  validUntil: '2027-01-06T07:00:00.000Z',
  isMailed: true,
};

export const createdUserFixture: ICreatedUser = {
  ...temporaryPasswordIssueFixture,
  id: userDetailFixture.id,
  name: userDetailFixture.name,
};

export const userLockResultFixture: IUserLockResult = { endedSessionCount: 2, standings: [] };

/** The two companies of the seed (FIN-01 UC 4.6): Hoàn Long, the root, and Mindra below it. */
export const companyPageFixture: IPaginatedResponse<ICompanyListItem> = {
  items: [
    {
      id: hoanLongFixture.id,
      code: 'HL',
      name: 'Công ty Hoàn Long',
      taxCode: '0101234567',
      parent: null,
      ownershipRatio: null,
      isDualRoleAllowed: true,
      dualRoleHolderCount: 1,
      isEvidenceMissing: true,
      status: ECompanyStatus.Active,
    },
    {
      id: mindraFixture.id,
      code: 'MDR',
      name: 'Công ty TNHH Mindra',
      taxCode: '0109876543',
      parent: { id: hoanLongFixture.id, code: 'HL', name: 'Hoàn Long' },
      ownershipRatio: '92.00',
      isDualRoleAllowed: false,
      dualRoleHolderCount: 0,
      isEvidenceMissing: false,
      status: ECompanyStatus.Inactive,
    },
  ],
  meta: { page: 1, limit: 50, total: 2, totalPages: 1 },
};

export const companyListActionsFixture: ICompanyListActions = { canCreate: true };

export const companyCreateOptionsFixture: ICompanyCreateOptions = {
  parentCompanies: [{ id: hoanLongFixture.id, code: 'HL', name: 'Hoàn Long' }],
  legalRepresentatives: [{ id: 'u-gd', name: 'Lê Quốc Bảo', isLocked: false }],
};

/** Mindra as an administrator at Hoàn Long sees it (Figma 739:96211): two evidence files. */
export const companyDetailFixture: ICompanyDetail = {
  id: mindraFixture.id,
  code: 'MDR',
  name: 'Công ty TNHH Mindra',
  shortName: 'Mindra',
  taxCode: '0109876543',
  address: '25 Duy Tân, Cầu Giấy, Hà Nội',
  isRoot: false,
  parent: { id: hoanLongFixture.id, code: 'HL', name: 'Hoàn Long' },
  ownershipRatio: '92.00',
  currency: COMPANY_CURRENCY,
  accountingRegime: EAccountingRegime.Circular99,
  chiefAccountant: { id: 'u-kt', name: 'Nguyễn Minh Khoa' },
  legalRepresentative: { id: 'u-gd', name: 'Lê Quốc Bảo' },
  isDualRoleAllowed: true,
  dualRoleHolderCount: 2,
  status: ECompanyStatus.Active,
  evidences: [
    {
      id: 'ev-2',
      fileName: 'Xac-nhan-sieu-nho-2027-ban-ky.pdf',
      sizeBytes: 319_488,
      uploadedAt: '2027-01-10T03:00:00.000Z',
      uploadedByName: 'Trần Đức Toàn',
      isCurrent: true,
    },
    {
      id: 'ev-1',
      fileName: 'Xac-nhan-sieu-nho-2027.pdf',
      sizeBytes: 300_000,
      uploadedAt: '2027-01-04T03:00:00.000Z',
      uploadedByName: 'Trần Đức Toàn',
      isCurrent: false,
    },
  ],
  updatedAt: '2027-01-10T03:00:00.000Z',
  actions: { canEdit: true, canUploadEvidence: true, canDeactivate: true, canReactivate: false },
};

export const companyEditOptionsFixture: ICompanyEditOptions = {
  parentCompanies: [{ id: hoanLongFixture.id, code: 'HL', name: 'Hoàn Long' }],
  chiefAccountants: [
    { id: 'u-kt', name: 'Nguyễn Minh Khoa', isLocked: false },
    { id: 'u-lan', name: 'Phạm Thị Lan', isLocked: false },
  ],
  legalRepresentatives: [
    { id: 'u-gd', name: 'Lê Quốc Bảo', isLocked: false },
    { id: 'u-hiep', name: 'Hiệp', isLocked: false },
  ],
};

const departmentRow = (
  row: Pick<IDepartmentTreeRow, 'id' | 'code' | 'name' | 'parentId' | 'depth'> &
    Partial<IDepartmentTreeRow>,
): IDepartmentTreeRow => ({
  head: null,
  status: EDepartmentStatus.Active,
  isHrDepartment: false,
  updatedAt: '2027-01-05T02:00:00.000Z',
  activeEmployeeCount: 1,
  actions: { canEdit: true, canDeactivate: true, canReactivate: false, canDelete: true },
  ...row,
});

/** The tree of Mindra (Figma 736:295173), as the head of HR sees it. */
export const departmentTreeFixture: IDepartmentTree = {
  rows: [
    departmentRow({
      id: 'd-bgd',
      code: 'BGD',
      name: 'Ban Giám đốc',
      parentId: null,
      depth: 0,
      head: { employeeId: 'e-bao', name: 'Lê Quốc Bảo' },
      activeEmployeeCount: 2,
    }),
    departmentRow({
      id: 'd-cl',
      code: 'CL',
      name: 'Bộ phận Chiến lược',
      parentId: 'd-bgd',
      depth: 1,
    }),
    departmentRow({
      id: 'd-kd',
      code: 'KD',
      name: 'Bộ phận Kinh doanh',
      parentId: 'd-bgd',
      depth: 1,
      activeEmployeeCount: 0,
      status: EDepartmentStatus.Inactive,
      actions: { canEdit: true, canDeactivate: false, canReactivate: true, canDelete: true },
    }),
    departmentRow({
      id: 'd-qc',
      code: 'QC',
      name: 'Bộ phận QC',
      parentId: 'd-bgd',
      depth: 1,
      head: { employeeId: 'e-trang', name: 'Đặng Thu Trang' },
      activeEmployeeCount: 2,
    }),
  ],
  canCreate: true,
};

export const departmentFormOptionsFixture: IDepartmentFormOptions = {
  parents: [
    { id: 'd-bgd', code: 'BGD', name: 'Ban Giám đốc' },
    { id: 'd-qc', code: 'QC', name: 'Bộ phận QC' },
  ],
  heads: [
    { employeeId: 'e-bao', employeeCode: 'NV001', name: 'Lê Quốc Bảo', isManager: true },
    { employeeId: 'e-trang', employeeCode: 'NV012', name: 'Đặng Thu Trang', isManager: false },
  ],
};

/** The history of QC (Figma 739:97278), newest first. */
export const departmentHistoryFixture: IPaginatedResponse<IRecordHistoryEntry> = {
  items: [
    {
      id: 'h-3',
      occurredAt: '2027-01-10T07:20:00.000Z',
      actorName: 'Vũ Thị Hạnh',
      change: ERecordHistoryChange.Updated,
      field: ERecordHistoryField.Head,
      before: 'Bùi Thị Ngọc',
      after: 'Đặng Thu Trang',
      parentName: null,
      followedCode: null,
      companyName: null,
      permissionCode: null,
    },
    {
      id: 'h-1',
      occurredAt: '2027-01-05T01:50:00.000Z',
      actorName: 'Vũ Thị Hạnh',
      change: ERecordHistoryChange.Created,
      field: null,
      before: null,
      after: 'QC · Phòng QC',
      parentName: 'Ban Giám đốc',
      followedCode: null,
      companyName: null,
      permissionCode: null,
    },
  ],
  meta: { page: 1, limit: 20, total: 2, totalPages: 1 },
};

/** "Hiện" on `partnerFixture`: its numbers in full. */
export const partnerRevealedNumbersFixture: IPartnerRevealedNumbers = {
  identityNo: null,
  otherIdentityNos: [],
  taxCode: partnerFixture.taxCode,
  bankAccounts: [
    { id: partnerBankAccountFixture.id, accountNo: partnerBankAccountFixture.accountNo },
  ],
};

/** "Xuất ra Excel" of the list that holds `partnerFixture`. */
export const partnerExportRowFixture: IPartnerExportRow = {
  code: partnerFixture.code,
  name: partnerFixture.name,
  kind: partnerFixture.kind,
  taxCode: partnerFixture.taxCode,
  address: partnerFixture.address,
  phone: partnerFixture.phone,
  email: partnerFixture.email,
  isCustomer: partnerFixture.isCustomer,
  isSupplier: partnerFixture.isSupplier,
  groups: partnerFixture.groups,
};

/** "Thiết lập theo pháp nhân" of `partnerFixture` at Hoàn Long: nothing saved, the defaults. */
export const partnerCompanySettingFixture: IPartnerCompanySetting = {
  company: { id: hoanLongFixture.id, code: hoanLongFixture.code, name: hoanLongFixture.name },
  isCompanyActive: true,
  saved: null,
  updatedAt: null,
  applied: {
    receivableAccountCode: '131',
    payableAccountCode: '331',
    creditLimit: null,
    receivableCreditDays: partnerFixture.receivableCreditDays,
    payableCreditDays: partnerFixture.payableCreditDays,
  },
  canUpdate: true,
};
