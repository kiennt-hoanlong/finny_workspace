import {
  EEmployeeStatus,
  EPayrollConfirmerRole,
  EPayrollRequestKind,
  EPayrollRequestStatus,
} from '@finny/shared';
import { UserStatus } from '@prisma/client';
import {
  TEmployeeRow,
  toEmployeeDetail,
  toEmployeeListRow,
  toProfilePersonalData,
} from './employee.view';

const decrypt = (stored: string): string => stored.replace(/^enc:/, '');

const row: TEmployeeRow = {
  id: 'emp-12',
  companyId: 'mdr',
  company: { code: 'MDR', name: 'Công ty Mindra', shortName: 'Mindra' },
  code: 'NV012',
  fullName: 'Trưởng bộ phận QC',
  user: {
    id: 'u-qc',
    email: 'qc@mindra.vn',
    name: 'Đặng Thu Trang',
    phone: '0912 345 678',
    status: UserStatus.LOCKED,
  },
  department: { id: 'dep-qc', code: 'QC', name: 'Bộ phận QC' },
  jobTitle: 'Trưởng bộ phận QC',
  manager: { id: 'emp-1', code: 'NV001', fullName: 'Giám đốc Mindra' },
  citizenId: 'enc:001190012345',
  personalTaxCode: null,
  socialInsuranceNo: 'enc:0123450358',
  bank: { id: 'vcb', code: 'VCB', shortName: 'Vietcombank', name: 'Ngân hàng Ngoại thương' },
  bankAccountNo: 'enc:0011009876543',
  bankAccountHolder: 'PHAM THI LAN',
  payrollAccountChangedAt: new Date('2027-01-05T08:10:00Z'),
  hireDate: new Date('2027-01-05T00:00:00Z'),
  resignationDate: null,
  rehireDate: null,
  status: EEmployeeStatus.Active,
  personalDataErasedAt: null,
  updatedAt: new Date('2027-01-11T02:00:00Z'),
};

describe('employee views', () => {
  it('shows the four personal numbers by their last four digits only (QT-21a)', () => {
    const detail = toEmployeeDetail(row, decrypt, null);

    expect(detail.citizenId).toBe('********2345');
    expect(detail.socialInsuranceNo).toBe('******0358');
    expect(detail.personalTaxCode).toBeNull();
    expect(detail.payrollAccount).toEqual({
      bank: { id: 'vcb', code: 'VCB', name: 'Vietcombank' },
      accountNo: '*********6543',
      holder: 'PHAM THI LAN',
    });
    expect(JSON.stringify(detail)).not.toContain('0011009876543');
  });

  it('masks an account number with letters by character, a short one whole (TASK-1483, QT-21a a)', () => {
    const shownAs = (accountNo: string): string | undefined =>
      toEmployeeDetail({ ...row, bankAccountNo: `enc:${accountNo}` }, decrypt, null).payrollAccount
        ?.accountNo;

    expect(shownAs('MINHAN6868')).toBe('******6868');
    expect(shownAs('6868')).toBe('****');
    expect(shownAs('7')).toBe('*');
  });

  it('answers the dates as calendar days and the linked account by its email', () => {
    const detail = toEmployeeDetail(row, decrypt, null);

    expect(detail.hireDate).toBe('2027-01-05');
    expect(detail.user).toEqual({
      id: 'u-qc',
      email: 'qc@mindra.vn',
      phone: '0912 345 678',
      isLocked: true,
    });
    expect(detail.manager).toEqual({ id: 'emp-1', code: 'NV001', name: 'Giám đốc Mindra' });
    expect(detail.isErased).toBe(false);
  });

  it('carries the waiting request', () => {
    const pending = {
      id: 'req-1',
      kind: EPayrollRequestKind.Change,
      submittedAt: '2027-01-11T02:00:00.000Z',
      submittedBy: 'Vũ Thị Hạnh',
      confirmerRole: EPayrollConfirmerRole.HrHead,
    };

    expect(toEmployeeDetail(row, decrypt, pending).pendingRequest).toEqual(pending);
  });

  it('has no payroll account while the bank is empty', () => {
    expect(
      toEmployeeDetail(
        { ...row, bank: null, bankAccountNo: null, bankAccountHolder: null },
        decrypt,
        null,
      ).payrollAccount,
    ).toBeNull();
  });

  it('lists a row with the columns of Bảng 3.8', () => {
    expect(
      toEmployeeListRow({ ...row, resignationDate: new Date('2027-01-20T00:00:00Z') }),
    ).toEqual({
      id: 'emp-12',
      code: 'NV012',
      fullName: 'Trưởng bộ phận QC',
      departmentName: 'Bộ phận QC',
      jobTitle: 'Trưởng bộ phận QC',
      manager: { id: 'emp-1', code: 'NV001', name: 'Giám đốc Mindra' },
      userEmail: 'qc@mindra.vn',
      resignationDate: '2027-01-20',
      status: EEmployeeStatus.Active,
    });
  });
});

describe('toProfilePersonalData (QT-21 j, QT-44.2 e, UC 4.2 H1a, H1b)', () => {
  const nothing = { callerId: 'u-qc', isCompanyActive: true, pending: null, latest: null };
  const sentAt = new Date('2027-01-11T02:00:00.000Z');

  it('gives the owner their numbers masked, per record, and the buttons to ask for a change', () => {
    expect(toProfilePersonalData(row, decrypt, nothing)).toEqual({
      employeeId: 'emp-12',
      employeeCode: 'NV012',
      companyId: 'mdr',
      companyName: 'Mindra',
      isCompanyActive: true,
      payrollAccount: {
        bank: { id: 'vcb', code: 'VCB', name: 'Vietcombank' },
        accountNo: '*********6543',
        holder: 'PHAM THI LAN',
      },
      citizenId: '********2345',
      personalTaxCode: null,
      socialInsuranceNo: '******0358',
      pendingRequest: null,
      lastRejectedRequest: null,
      canSubmitPayrollRequest: true,
    });
  });

  it('shows the request that waits, which only its sender withdraws, and no button (Đ1a)', () => {
    const pending = {
      id: 'req-1',
      kind: EPayrollRequestKind.Remove,
      submittedAt: sentAt,
      submittedById: 'u-qc',
    };
    const latest = {
      status: EPayrollRequestStatus.Pending,
      submittedAt: sentAt,
      rejectReason: null,
    };

    expect(toProfilePersonalData(row, decrypt, { ...nothing, pending, latest })).toMatchObject({
      pendingRequest: {
        id: 'req-1',
        kind: EPayrollRequestKind.Remove,
        submittedAt: '2027-01-11T02:00:00.000Z',
        canWithdraw: true,
      },
      lastRejectedRequest: null,
      canSubmitPayrollRequest: false,
    });
    expect(
      toProfilePersonalData(row, decrypt, {
        ...nothing,
        pending: { ...pending, submittedById: 'u-hr' },
        latest,
      }).pendingRequest,
    ).toMatchObject({ canWithdraw: false });
  });

  it('tells why the latest request was rejected, and lets the owner ask again (H57, E46)', () => {
    const latest = {
      status: EPayrollRequestStatus.Rejected,
      submittedAt: sentAt,
      rejectReason: 'Sai tên chủ tài khoản',
    };

    expect(toProfilePersonalData(row, decrypt, { ...nothing, latest })).toMatchObject({
      lastRejectedRequest: {
        submittedAt: '2027-01-11T02:00:00.000Z',
        reason: 'Sai tên chủ tài khoản',
      },
      canSubmitPayrollRequest: true,
    });
  });

  it('says nothing of a rejection once a later request was withdrawn or approved (E53)', () => {
    for (const status of [EPayrollRequestStatus.Withdrawn, EPayrollRequestStatus.Approved]) {
      const latest = { status, submittedAt: sentAt, rejectReason: null };

      expect(
        toProfilePersonalData(row, decrypt, { ...nothing, latest }).lastRejectedRequest,
      ).toBeNull();
    }
  });

  it('offers no button while the company of the record is inactive (H58, QT-16.2 a)', () => {
    expect(
      toProfilePersonalData(row, decrypt, { ...nothing, isCompanyActive: false }),
    ).toMatchObject({ isCompanyActive: false, canSubmitPayrollRequest: false });
  });
});
