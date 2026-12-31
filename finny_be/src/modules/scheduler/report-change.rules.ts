import {
  EAuditAction,
  EAuditObjectType,
  EEmployeeStatus,
  EEmployeeWarning,
  EPayrollConfirmerRole,
  EPayrollRequestKind,
  EPayrollRequestStatus,
} from '@finny/shared';

/** An audit line as the report reads it: what was done to what, with the values it kept. */
export interface IChange {
  action: string;
  objectType: string;
  before: unknown;
  after: unknown;
}

const OBJECTS: Readonly<Record<string, string>> = {
  [EAuditObjectType.User]: 'tài khoản người dùng',
  [EAuditObjectType.Session]: 'phiên đăng nhập',
  [EAuditObjectType.Company]: 'pháp nhân',
  [EAuditObjectType.CompanyDualRoleEvidence]: 'tệp căn cứ kiêm nhiệm',
  [EAuditObjectType.Role]: 'vai trò',
  [EAuditObjectType.RolePermission]: 'ma trận quyền',
  [EAuditObjectType.UserCompanyRole]: 'vai trò của người dùng',
  [EAuditObjectType.Department]: 'phòng ban',
  [EAuditObjectType.Employee]: 'hồ sơ nhân viên',
  [EAuditObjectType.PayrollAccountRequest]: 'đề nghị đổi tài khoản nhận lương',
  [EAuditObjectType.ScheduledJob]: 'việc chạy nền',
  [EAuditObjectType.AuditLog]: 'nhật ký truy cập',
  [EAuditObjectType.Screen]: 'màn hình',
};

const ACTIONS: Readonly<Record<string, string>> = {
  [EAuditAction.Create]: 'tạo',
  [EAuditAction.Update]: 'sửa',
  [EAuditAction.Delete]: 'xóa',
  [EAuditAction.EmergencyLock]: 'khóa khẩn',
  [EAuditAction.TempLock]: 'khóa tạm',
  [EAuditAction.RetentionPurge]: 'xóa theo hạn lưu',
  [EAuditAction.JobFailed]: 'hỏng',
  [EAuditAction.Export]: 'xuất',
  [EAuditAction.Print]: 'in',
};

const KINDS: Readonly<Record<string, string>> = {
  [EPayrollRequestKind.Add]: 'nhập',
  [EPayrollRequestKind.Change]: 'đổi',
  [EPayrollRequestKind.Remove]: 'bỏ',
};

const DECISIONS: Readonly<Record<string, string>> = {
  [EPayrollRequestStatus.Approved]: 'xác nhận',
  [EPayrollRequestStatus.Rejected]: 'từ chối',
  [EPayrollRequestStatus.Withdrawn]: 'rút',
};

/** A number another record is paid on, or waits to be paid on (QT-44.7b). */
const DUPLICATE_WARNINGS: readonly unknown[] = [
  EEmployeeWarning.PayrollAccountInUse,
  EEmployeeWarning.PayrollAccountPending,
];

type TValues = Readonly<Record<string, unknown>>;

/** The values an audit line kept, as an object; anything else reads as none. */
export const readValues = (value: unknown): TValues =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as TValues) : {};

/** "ghi", "sửa" or "hủy" a date, read from whether it was empty before and after. */
const describeDate = (before: unknown, after: unknown, what: string): string => {
  if (before === null || before === undefined) return `ghi ${what}`;
  return after === null ? `hủy ${what}` : `sửa ${what}`;
};

const describeLink = (before: unknown, after: unknown): string => {
  if (before === null || before === undefined) return 'nối tài khoản người dùng';
  return after === null ? 'bỏ tài khoản người dùng' : 'đổi tài khoản người dùng';
};

/** The status a record moved between, when it moved: resigning or working again. */
const describeStatus = (before: TValues, after: TValues): string | null => {
  if (after.resignationMistaken === 'true') return 'làm việc lại với ô Ghi nhầm ngày nghỉ việc';
  if (before.status === after.status || after.status === undefined) return null;
  return after.status === EEmployeeStatus.Resigned ? 'nhân viên nghỉ việc' : 'làm việc lại';
};

/** Bảng 3.3b, "Hồ sơ nhân viên": every field the change touched that the table names. */
const describeRecordUpdate = (before: TValues, after: TValues): string => {
  const status = describeStatus(before, after);
  if (status !== null) return status;
  const parts: string[] = 'code' in after ? ['sửa mã nhân viên'] : [];
  if ('resignationDate' in after) {
    const date = describeDate(before.resignationDate, after.resignationDate, 'ngày nghỉ việc');
    parts.push(date === 'ghi ngày nghỉ việc' ? 'ghi nhận ngày nghỉ việc' : date);
  }
  if ('rehireDate' in after) {
    parts.push(describeDate(before.rehireDate, after.rehireDate, 'ngày làm việc lại'));
  }
  if ('userId' in after) parts.push(describeLink(before.userId, after.userId));
  if ('departmentId' in after) parts.push('đổi phòng ban');
  if ('managerId' in after) parts.push('đổi quản lý trực tiếp');
  if ('bankAccountNo' in after) parts.push('đổi tài khoản nhận lương');
  return parts.length > 0 ? parts.join(', ') : 'sửa hồ sơ nhân viên';
};

const describeRecord = ({ action, before, after }: IChange): string | null => {
  switch (action) {
    case EAuditAction.Create:
      return 'thêm hồ sơ nhân viên';
    case EAuditAction.Delete:
      return 'xóa hồ sơ nhân viên';
    case EAuditAction.RetentionPurge:
      return 'xóa trắng dữ liệu cá nhân hết hạn lưu';
    case EAuditAction.Update:
      return describeRecordUpdate(readValues(before), readValues(after));
    default:
      return null;
  }
};

/**
 * Who stands in for the usual confirmer of Bảng 3.2 (QT-44.5 d, h), as the request kept it when it
 * was sent. A line written before TASK-1353 only says the director decided instead.
 */
const describeSubstitute = (values: TValues): string[] => {
  if (values.hasConfirmer === false) return ['chưa có người xác nhận hợp lệ'];
  if (values.isConfirmerFallback !== true && values.isApproverFallback !== true) return [];
  return values.confirmerRole === EPayrollConfirmerRole.HrHead
    ? ['Trưởng bộ phận nhân sự của công ty mẹ xác nhận thay']
    : ['Tổng giám đốc xác nhận thay'];
};

/**
 * QT-44.2 f, QT-44.5, QT-44.7b: the kind sent, a number paying another record, no bank document,
 * who confirms instead.
 */
const describeRequest = ({ action, after }: IChange): string | null => {
  const values = readValues(after);
  if (action === EAuditAction.Create) {
    const acknowledged = Array.isArray(values.acknowledged) ? values.acknowledged : [];
    return [
      `gửi đề nghị ${KINDS[String(values.kind)] ?? 'đổi'} tài khoản nhận lương`,
      ...(acknowledged.some((code) => DUPLICATE_WARNINGS.includes(code))
        ? ['số tài khoản trùng hồ sơ khác']
        : []),
      ...(values.documentName === null ? ['thiếu giấy tờ ngân hàng'] : []),
      ...describeSubstitute(values),
    ].join(', ');
  }
  const decision = DECISIONS[String(values.status)];
  return action === EAuditAction.Update && decision
    ? `${decision} đề nghị tài khoản nhận lương`
    : null;
};

/** Bảng 3.3b, "Phòng ban": the head, the parent, the name and the HR mark (QT-17 h). */
const describeDepartment = ({ action, before, after }: IChange): string | null => {
  if (action !== EAuditAction.Update && action !== EAuditAction.Create) return null;
  const [was, now] = [readValues(before), readValues(after)];
  const parts: string[] = [];
  if (action === EAuditAction.Create) {
    parts.push('thêm phòng ban');
    if (typeof now.headUserId === 'string') parts.push('đặt trưởng phòng');
  }
  if (action === EAuditAction.Update && 'headUserId' in now) {
    if (was.headUserId === null || was.headUserId === undefined) parts.push('đặt trưởng phòng');
    else parts.push(now.headUserId === null ? 'bỏ trưởng phòng' : 'đổi trưởng phòng');
  }
  if (action === EAuditAction.Update && 'parentId' in now) parts.push('đổi phòng ban cha');
  if (action === EAuditAction.Update && 'name' in now) parts.push('đổi tên phòng ban');
  if (now.isHrDepartment === true) parts.push('đặt dấu Bộ phận Nhân sự');
  if (now.isHrDepartment === false && was.isHrDepartment === true) {
    parts.push('bỏ dấu Bộ phận Nhân sự');
  }
  return parts.length > 0 ? parts.join(', ') : null;
};

const DESCRIBERS: Readonly<Record<string, (change: IChange) => string | null>> = {
  [EAuditObjectType.Department]: describeDepartment,
  [EAuditObjectType.Employee]: describeRecord,
  [EAuditObjectType.PayrollAccountRequest]: describeRequest,
};

/** What a report line says was done: the case of Bảng 3.3b, or the action and the object. */
export const describeChange = (change: IChange): string =>
  DESCRIBERS[change.objectType]?.(change) ??
  `${ACTIONS[change.action] ?? change.action.toLowerCase()} ${OBJECTS[change.objectType] ?? change.objectType}`;

/** The lines of Bảng 3.3b "Dòng cần chú ý" this module owns, each naming whom it is about. */
export interface IAttention {
  /** QT-43.4 d: every record resigned, yet a role or an open account remains. */
  resignedStillOpen: readonly string[];
  /** QT-02 c: holds a role, linked to no record. */
  roleWithoutRecord: readonly string[];
  /** QT-21 c: a record with no citizen id. */
  missingCitizenId: readonly string[];
}

export const composeAttentionLines = ({
  resignedStillOpen,
  roleWithoutRecord,
  missingCitizenId,
}: IAttention): string[] => [
  ...resignedStillOpen.map(
    (who) => `Cần chú ý · ${who} · đã nghỉ việc mà còn vai trò hoặc tài khoản còn mở`,
  ),
  ...roleWithoutRecord.map(
    (who) => `Cần chú ý · ${who} · có vai trò mà không nối hồ sơ nhân viên nào`,
  ),
  ...missingCitizenId.map((who) => `Cần chú ý · ${who} · hồ sơ thiếu số CCCD`),
];
