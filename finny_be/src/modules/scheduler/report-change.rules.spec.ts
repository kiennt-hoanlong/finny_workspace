import {
  EAuditAction,
  EAuditObjectType,
  EEmployeeStatus,
  EEmployeeWarning,
  EPayrollConfirmerRole,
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
    [{ code: 'NV012' }, { code: 'NV99' }, 'sửa mã nhân viên'],
  ])('names the change of a record from %j to %j (H30)', (before, after, expected) => {
    expect(describeChange(change({ before, after }))).toBe(expected);
  });

  it('names a removal of old lines of the log, and an export or a print of a screen', () => {
    expect(
      describeChange(
        change({ action: EAuditAction.RetentionPurge, objectType: EAuditObjectType.AuditLog }),
      ),
    ).toBe('xóa theo hạn lưu nhật ký truy cập');
    expect(
      describeChange(change({ action: EAuditAction.Export, objectType: EAuditObjectType.Screen })),
    ).toBe('xuất màn hình');
    expect(
      describeChange(change({ action: EAuditAction.Print, objectType: EAuditObjectType.Screen })),
    ).toBe('in màn hình');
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
      'gửi đề nghị nhập tài khoản nhận lương, số tài khoản trùng hồ sơ khác, Tổng giám đốc xác nhận thay',
    );
  });

  it.each([
    [{ documentName: null }, ', thiếu giấy tờ ngân hàng'],
    [{ documentName: 'Giay-xac-nhan-TK.pdf' }, ''],
  ])('names a request sent without its bank document: %j (QT-44.2 f, TASK-1485)', (kept, said) => {
    expect(
      describeChange(
        request({
          action: EAuditAction.Create,
          after: { kind: EPayrollRequestKind.Add, acknowledged: [], ...kept },
        }),
      ),
    ).toBe(`gửi đề nghị nhập tài khoản nhận lương${said}`);
  });

  it.each([
    [{ confirmerRole: EPayrollConfirmerRole.HrHead, isConfirmerFallback: false }, ''],
    [
      { confirmerRole: EPayrollConfirmerRole.HrHead, isConfirmerFallback: true },
      ', Trưởng bộ phận nhân sự của công ty mẹ xác nhận thay',
    ],
    [
      { confirmerRole: EPayrollConfirmerRole.Ceo, isConfirmerFallback: true },
      ', Tổng giám đốc xác nhận thay',
    ],
    [
      {
        confirmerRole: EPayrollConfirmerRole.HrHead,
        isConfirmerFallback: false,
        hasConfirmer: false,
      },
      ', chưa có người xác nhận hợp lệ',
    ],
  ])('names who confirms instead of the usual confirmer: %j (QT-44.5 d, h)', (kept, expected) => {
    expect(
      describeChange(
        request({
          action: EAuditAction.Create,
          after: { kind: EPayrollRequestKind.Change, acknowledged: [], ...kept },
        }),
      ),
    ).toBe(`gửi đề nghị đổi tài khoản nhận lương${expected}`);
  });

  const department = (before: object | null, after: object, action: string = EAuditAction.Update) =>
    change({ objectType: EAuditObjectType.Department, action, before, after });

  it.each([
    [{ isHrDepartment: false }, { isHrDepartment: true }, 'đặt dấu Bộ phận Nhân sự'],
    [{ isHrDepartment: true }, { isHrDepartment: false }, 'bỏ dấu Bộ phận Nhân sự'],
    [{ name: 'Bộ phận QC' }, { name: 'Bộ phận Kiểm thử' }, 'đổi tên phòng ban'],
    [{ headUserId: null }, { headUserId: 'u1' }, 'đặt trưởng phòng'],
    [{ headUserId: 'u1' }, { headUserId: 'u2' }, 'đổi trưởng phòng'],
    [{ headUserId: 'u1' }, { headUserId: null }, 'bỏ trưởng phòng'],
    [{ parentId: null }, { parentId: 'd1' }, 'đổi phòng ban cha'],
    [
      { name: 'A', isHrDepartment: false },
      { name: 'B', isHrDepartment: true },
      'đổi tên phòng ban, đặt dấu Bộ phận Nhân sự',
    ],
  ])(
    'names the change of a department from %j to %j (Bảng 3.3b, QT-17 h, H78)',
    (before, after, expected) => {
      expect(describeChange(department(before, after))).toBe(expected);
    },
  );

  it('names a department added, with the HR mark it starts with', () => {
    expect(
      describeChange(
        department(
          null,
          { code: 'NS', isHrDepartment: true, status: 'ACTIVE' },
          EAuditAction.Create,
        ),
      ),
    ).toBe('thêm phòng ban, đặt dấu Bộ phận Nhân sự');
    expect(
      describeChange(department(null, { code: 'QC', isHrDepartment: false }, EAuditAction.Create)),
    ).toBe('thêm phòng ban');
    // Bảng 3.3b: a department added with its head also has its head set.
    expect(
      describeChange({
        action: EAuditAction.Create,
        objectType: EAuditObjectType.Department,
        before: null,
        after: { code: 'NS', headUserId: 'u1', isHrDepartment: false },
      }),
    ).toBe('thêm phòng ban, đặt trưởng phòng');
  });

  it('keeps the usual words for what else happens to a department', () => {
    expect(describeChange(department({ status: 'ACTIVE' }, { status: 'INACTIVE' }))).toBe(
      'sửa phòng ban',
    );
    expect(describeChange(department({ code: 'QC' }, {}, EAuditAction.Delete))).toBe(
      'xóa phòng ban',
    );
  });

  it.each([
    [EPayrollRequestStatus.Approved, 'xác nhận đề nghị tài khoản nhận lương'],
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
