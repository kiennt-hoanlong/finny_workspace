import { EEmployeeStatus, EPayrollRequestKind, EPayrollRequestStatus } from '@finny/shared';

import type {
  IEmployeeDetail,
  IEmployeeFormOptions,
  IEmployeeListRow,
  IPayrollApproval,
  IPayrollRequestRow,
  IPendingApprovalRow,
} from '@finny/shared';

/** NV012 at Mindra, working, as HR sees it (Figma 736:295904). */
export const employeeDetailFixture: IEmployeeDetail = {
  id: '6f9a1b2c-0000-4000-8000-000000000012',
  companyId: 'b1f2c3d4-0000-4000-8000-0000000000a2',
  companyName: 'Mindra',
  code: 'NV012',
  fullName: 'Đặng Thu Trang',
  user: { id: 'u-qc', email: 'qc@mindra.vn', phone: null, isLocked: false },
  department: { id: 'dep-qc', code: 'QC', name: 'Bộ phận QC' },
  jobTitle: 'Trưởng bộ phận QC',
  manager: { id: 'emp-1', code: 'NV001', name: 'Lê Quốc Bảo' },
  citizenId: '********2345',
  personalTaxCode: '******4271',
  socialInsuranceNo: '******0358',
  payrollAccount: {
    bank: { id: 'bank-vcb', code: 'VCB', name: 'Vietcombank' },
    accountNo: '*********6543',
    holder: 'PHAM THI LAN',
  },
  payrollAccountChangedAt: '2027-01-05T08:10:00.000Z',
  hireDate: '2027-01-05',
  resignationDate: null,
  rehireDate: null,
  status: EEmployeeStatus.Active,
  isErased: false,
  pendingRequest: null,
  payrollRequestHint: null,
  updatedAt: '2027-01-11T02:00:00.000Z',
  actions: {
    canEdit: true,
    canDelete: true,
    canRecordResignation: true,
    canChangeResignation: false,
    canRehire: false,
    canChangeRehire: false,
    canReveal: true,
    canOpenDocuments: true,
  },
};

export const employeeListRowFixture: IEmployeeListRow = {
  id: employeeDetailFixture.id,
  code: 'NV012',
  fullName: 'Đặng Thu Trang',
  departmentName: 'Bộ phận QC',
  jobTitle: 'Trưởng bộ phận QC',
  manager: { id: 'emp-1', code: 'NV001', name: 'Lê Quốc Bảo' },
  userEmail: 'qc@mindra.vn',
  resignationDate: null,
  status: EEmployeeStatus.Active,
};

export const employeeFormOptionsFixture: IEmployeeFormOptions = {
  departments: [{ id: 'dep-qc', code: 'QC', name: 'Bộ phận QC' }],
  managers: [{ id: 'emp-1', code: 'NV001', name: 'Lê Quốc Bảo' }],
  users: [{ id: 'u-qc', name: 'Đặng Thu Trang', email: 'qc@mindra.vn' }],
  banks: [{ id: 'bank-vcb', code: 'VCB', name: 'Vietcombank' }],
};

export const payrollRequestRowFixture: IPayrollRequestRow = {
  id: 'req-1',
  kind: EPayrollRequestKind.Change,
  submittedAt: '2027-01-11T02:00:00.000Z',
  submittedBy: 'Đặng Thu Trang',
  newBank: { id: 'bank-tcb', code: 'TCB', name: 'Techcombank' },
  newAccountNo: '*********9012',
  status: EPayrollRequestStatus.Pending,
  decidedBy: null,
  decidedAt: null,
  rejectReason: null,
  documentName: 'Giay-xac-nhan-TK.pdf',
  canOpenDocument: true,
  isMissingFile: false,
};

export const pendingApprovalFixture: IPendingApprovalRow = {
  id: 'req-1',
  kind: EPayrollRequestKind.Change,
  company: {
    id: 'b1f2c3d4-0000-4000-8000-0000000000a2',
    code: 'MDR',
    name: 'Mindra',
    isActive: true,
  },
  employee: { id: employeeDetailFixture.id, code: 'NV012', name: 'Đặng Thu Trang' },
  submittedBy: 'Đặng Thu Trang',
  submittedAt: '2027-01-11T02:00:00.000Z',
  daysWaiting: 1,
  isMissingFile: false,
};

export const payrollApprovalFixture: IPayrollApproval = {
  id: 'req-1',
  kind: EPayrollRequestKind.Change,
  status: EPayrollRequestStatus.Pending,
  company: { id: 'b1f2c3d4-0000-4000-8000-0000000000a2', code: 'MDR', name: 'Mindra' },
  employee: { id: employeeDetailFixture.id, code: 'NV012', name: 'Đặng Thu Trang' },
  current: {
    bank: { id: 'bank-vcb', code: 'VCB', name: 'Vietcombank' },
    accountNo: '*********6543',
    holder: 'DANG THU TRANG',
  },
  proposed: {
    bank: { id: 'bank-tcb', code: 'TCB', name: 'Techcombank' },
    accountNo: '1903456789012',
    holder: 'DANG THU TRANG',
  },
  reason: 'Đổi sang ngân hàng gần nhà',
  submittedBy: 'Đặng Thu Trang',
  submittedAt: '2027-01-11T02:00:00.000Z',
  documentName: 'Giay-xac-nhan-TK.pdf',
  isMissingFile: false,
  inUseBy: null,
  linkChangedAt: null,
  senderEmailChangedAt: null,
  isOwnerLocked: false,
};
