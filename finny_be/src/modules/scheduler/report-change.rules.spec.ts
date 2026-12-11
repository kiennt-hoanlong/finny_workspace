import {
  EAuditAction,
  EAuditObjectType,
  EEmployeeStatus,
  EEmployeeWarning,
  EPayrollRequestKind,
  EPayrollRequestStatus,
} from '@finny/shared';
import { composeAttentionLines, describeChange, IChange } from './report-change.rules';

const change = (overrides: Partial<IChange>): IChange => ({
  action: EAuditAction.Update,
  objectType: EAuditObjectType.Employee,
  before: null,
  after: null,
  ...overrides,
});

describe('what a line of the monthly report says happened (Bảng 3.3b)', () => {
  it.each([
    [{ resignationDate: null }, { resignationDate: '2027-01-20' }, 'ghi nhận ngày nghỉ việc'],
    [{ resignationDate: '2027-01-20' }, { resignationDate: '2027-01-25' }, 'sửa ngày nghỉ việc'],
    [{ resignationDate: '2027-01-20' }, { resignationDate: null }, 'hủy ngày nghỉ việc'],
    [
      { status: EEmployeeStatus.Active },
      { status: EEmployeeStatus.Resigned },
      'nhân viên nghỉ việc',
    ],
    [
      { status: EEmployeeStatus.Resigned, rehireDate: null },
      { status: EEmployeeStatus.Active, rehireDate: null },
      'làm việc lại',
    ],
    [
      { status: EEmployeeStatus.Resigned, rehireDate: null },
      { status: EEmployeeStatus.Resigned, rehireDate: '2027-03-01' },
      'ghi ngày làm việc lại',
    ],
    [
      { status: EEmployeeStatus.Resigned, rehireDate: '2027-03-01' },
      { status: EEmployeeStatus.Resigned, rehireDate: '2027-03-05' },
      'sửa ngày làm việc lại',
    ],
    [{ rehireDate: '2027-03-01' }, { rehireDate: null }, 'hủy ngày làm việc lại'],
    [
      { status: EEmployeeStatus.Resigned },
      { status: EEmployeeStatus.Active, resignationMistaken: 'true' },
      'làm việc lại với ô Ghi nhầm ngày nghỉ việc',
    ],
    [{ userId: null }, { userId: 'u1' }, 'nối tài khoản người dùng'],
    [{ userId: 'u1' }, { userId: 'u2' }, 'đổi tài khoản người dùng'],
    [{ userId: 'u1' }, { userId: null }, 'bỏ tài khoản người dùng'],
    [
      { departmentId: 'd1', managerId: null },
      { departmentId: 'd2', managerId: 'e1' },
      'đổi phòng ban, đổi quản lý trực tiếp',
    ],
    [{ bankAccountNo: '*6543' }, { bankAccountNo: '*9012' }, 'đổi tài khoản nhận lương'],
    [{ jobTitle: 'QC' }, { jobTitle: 'Trưởng QC' }, 'sửa hồ sơ nhân viên'],
  ])('names the change of a record from %j to %j (H30)', (before, after, expected) => {
    expect(describeChange(change({ before, after }))).toBe(expected);
  });

  it('names the creation, deletion and erasure of a record', () => {
    expect(describeChange(change({ action: EAuditAction.Create }))).toBe('thêm hồ sơ nhân viên');
    expect(describeChange(change({ action: EAuditAction.Delete }))).toBe('xóa hồ sơ nhân viên');
    expect(describeChange(change({ action: EAuditAction.RetentionPurge }))).toBe(
      'xóa trắng dữ liệu cá nhân hết hạn lưu',
    );
  });

  const request = (overrides: Partial<IChange>): IChange =>
    change({ objectType: EAuditObjectType.PayrollAccountRequest, ...overrides });

  it('names the kind of request sent, and a number that pays another record (E09)', () => {
    expect(
      describeChange(
        request({
          action: EAuditAction.Create,
          after: { kind: EPayrollRequestKind.Change, acknowledged: [] },
        }),
      ),
    ).toBe('gửi đề nghị đổi tài khoản nhận lương');
    expect(
      describeChange(
        request({
          action: EAuditAction.Create,
          after: {
            kind: EPayrollRequestKind.Add,
            acknowledged: [EEmployeeWarning.PayrollAccountInUse],
            isApproverFallback: true,
          },
        }),
      ),
    ).toBe(
      'gửi đề nghị nhập tài khoản nhận lương, số tài khoản trùng hồ sơ khác, Tổng giám đốc duyệt thay',
    );
  });

  it.each([
    [EPayrollRequestStatus.Approved, 'duyệt đề nghị tài khoản nhận lương'],
    [EPayrollRequestStatus.Rejected, 'từ chối đề nghị tài khoản nhận lương'],
    [EPayrollRequestStatus.Withdrawn, 'rút đề nghị tài khoản nhận lương'],
  ])('names the end of a request: %s', (status, expected) => {
    expect(describeChange(request({ after: { status } }))).toBe(expected);
  });

  it('falls back to the action and the object for the other lines', () => {
    expect(
      describeChange(change({ action: EAuditAction.TempLock, objectType: EAuditObjectType.User })),
    ).toBe('khóa tạm tài khoản người dùng');
  });
});

describe('the lines that need attention (Bảng 3.3b, QT-43.4, QT-02, QT-21)', () => {
  it('lists each person or record once, under its reason', () => {
    expect(
      composeAttentionLines({
        resignedStillOpen: ['Trưởng bộ phận QC'],
        roleWithoutRecord: ['Kiểm toán viên'],
        missingCitizenId: ['NV001 Nguyễn Văn An'],
      }),
    ).toEqual([
      'Cần chú ý · Trưởng bộ phận QC · đã nghỉ việc mà còn vai trò hoặc tài khoản còn mở',
      'Cần chú ý · Kiểm toán viên · có vai trò mà không nối hồ sơ nhân viên nào',
      'Cần chú ý · NV001 Nguyễn Văn An · hồ sơ thiếu số CCCD',
    ]);
  });
});
