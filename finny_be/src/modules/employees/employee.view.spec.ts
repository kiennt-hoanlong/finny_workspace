import { EEmployeeStatus, EPayrollRequestKind } from '@finny/shared';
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
  user: { id: 'u-qc', email: 'qc@mindra.vn', name: 'Đặng Thu Trang' },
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

  it('answers the dates as calendar days and the linked account by its email', () => {
    const detail = toEmployeeDetail(row, decrypt, null);

    expect(detail.hireDate).toBe('2027-01-05');
    expect(detail.user).toEqual({ id: 'u-qc', email: 'qc@mindra.vn' });
    expect(detail.manager).toEqual({ id: 'emp-1', code: 'NV001', name: 'Giám đốc Mindra' });
    expect(detail.isErased).toBe(false);
  });

  it('carries the waiting request', () => {
    const pending = {
      id: 'req-1',
      kind: EPayrollRequestKind.Change,
      submittedAt: '2027-01-11T02:00:00.000Z',
      submittedBy: 'Vũ Thị Hạnh',
      approverRole: 'CHIEF_ACCOUNTANT' as const,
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

describe('toProfilePersonalData (QT-21 j, QT-44.2 e)', () => {
  it('gives the owner their numbers masked, per company, with their waiting request', () => {
    expect(
      toProfilePersonalData(row, decrypt, {
        kind: EPayrollRequestKind.Change,
        submittedAt: '2027-01-11T02:00:00.000Z',
      }),
    ).toEqual({
      companyId: 'mdr',
      companyName: 'Mindra',
      payrollAccount: {
        bank: { id: 'vcb', code: 'VCB', name: 'Vietcombank' },
        accountNo: '*********6543',
        holder: 'PHAM THI LAN',
      },
      citizenId: '********2345',
      personalTaxCode: null,
      socialInsuranceNo: '******0358',
      pendingRequest: { kind: EPayrollRequestKind.Change, submittedAt: '2027-01-11T02:00:00.000Z' },
    });
  });
});
