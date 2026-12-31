import { EAuditAction, EAuditModule, EAuditObjectType, EAuditSource } from './audit-log';
import { ADMIN_LIST_PAGE_SIZE } from './company';

/**
 * `GET /audit-logs`, `GET /audit-logs/filter-options`: the screen "Nhật ký truy cập"
 * (FIN-21 UC-02). Reading needs the View cell of FIN-21; nothing here writes.
 */

/** 50 lines a page (UC-02 step 1). */
export const AUDIT_LOG_PAGE_SIZE = ADMIN_LIST_PAGE_SIZE;
/** "Mã truy vết" (filter 7). */
export const AUDIT_TRACE_ID_MAX_LENGTH = 64;
/** "Bản ghi bị tác động" (filter 8). */
export const AUDIT_SUBJECT_SEARCH_MAX_LENGTH = 100;
/** "Số thứ tự" (filter 9). */
export const AUDIT_SEQ_MAX_DIGITS = 18;

/** In place of a company id: the lines of data shared by every company ("Dùng chung"). */
export const AUDIT_SHARED_COMPANY = 'SHARED';
/** In place of a user id: the lines the system wrote on its own ("Hệ thống"). */
export const AUDIT_SYSTEM_ACTOR = 'SYSTEM';

/** The seven columns of the list, each of which sorts it (decided by the owner, 30/12/2026). */
export const EAuditLogSort = {
  OccurredAt: 'occurredAt',
  Company: 'company',
  Actor: 'actor',
  Action: 'action',
  Module: 'module',
  ObjectType: 'objectType',
  Subject: 'subject',
} as const;

export type EAuditLogSort = (typeof EAuditLogSort)[keyof typeof EAuditLogSort];

export const EAuditLogSortDirection = { Asc: 'asc', Desc: 'desc' } as const;

export type EAuditLogSortDirection =
  (typeof EAuditLogSortDirection)[keyof typeof EAuditLogSortDirection];

/** The actions whose badge warns (UC-02 step 2). */
export const AUDIT_WARNING_ACTIONS: readonly EAuditAction[] = [
  EAuditAction.Delete,
  EAuditAction.Cancel,
  EAuditAction.Reopen,
  EAuditAction.Rejected,
  EAuditAction.TempLock,
  EAuditAction.EmergencyLock,
];

/**
 * The names the list is sorted by, in Vietnamese, whatever the language of the screen (decided by
 * the owner, 30/12/2026). They are sort keys: what the screen shows comes from its locale files,
 * which a test of the frontend holds equal to these.
 */
export const AUDIT_ACTION_SORT_NAMES: Record<EAuditAction, string> = {
  [EAuditAction.Create]: 'Thêm',
  [EAuditAction.Update]: 'Sửa',
  [EAuditAction.Delete]: 'Xóa',
  [EAuditAction.Post]: 'Ghi sổ',
  [EAuditAction.Unpost]: 'Bỏ ghi sổ',
  [EAuditAction.AmendPosted]: 'Sửa bút toán đã ghi sổ',
  [EAuditAction.Reverse]: 'Đảo bút toán',
  [EAuditAction.Cancel]: 'Hủy',
  [EAuditAction.Approve]: 'Duyệt',
  [EAuditAction.LockPeriod]: 'Khóa kỳ',
  [EAuditAction.Reopen]: 'Mở lại',
  [EAuditAction.LedgerMismatch]: 'Lệch sổ',
  [EAuditAction.ChangePolicy]: 'Đổi chính sách',
  [EAuditAction.ConfirmDifference]: 'Xác nhận chênh lệch',
  [EAuditAction.Login]: 'Đăng nhập',
  [EAuditAction.Export]: 'Xuất',
  [EAuditAction.Print]: 'In',
  [EAuditAction.RetentionPurge]: 'Xóa theo hạn lưu',
  [EAuditAction.Reveal]: 'Hiện',
  [EAuditAction.Rejected]: 'Bị từ chối',
  [EAuditAction.BackupRestore]: 'Khôi phục sao lưu',
  [EAuditAction.EmergencyLock]: 'Khóa khẩn',
  [EAuditAction.TempLock]: 'Khóa tạm',
  [EAuditAction.JobFailed]: 'Việc chạy hỏng',
  [EAuditAction.Logout]: 'Đăng xuất',
};

/** The names of the modules, as the permission matrix shows them (decided by the owner, 31/12/2026). */
export const AUDIT_MODULE_SORT_NAMES: Record<EAuditModule, string> = {
  [EAuditModule.Fin01]: 'Quản trị hệ thống',
  [EAuditModule.Fin01Hr]: 'Nhân viên, phòng ban',
  [EAuditModule.Fin02]: 'Danh mục kế toán',
  [EAuditModule.Fin03]: 'Danh bạ đối tác',
  [EAuditModule.Fin04]: 'Kết nối hệ thống',
  [EAuditModule.Fin13]: 'Bút toán và sổ cái',
  [EAuditModule.Fin21]: 'Nhật ký và kiểm toán',
};

/** Until the BA answers issue #131: the names the screens of each module give their records. */
export const AUDIT_OBJECT_TYPE_SORT_NAMES: Record<EAuditObjectType, string> = {
  [EAuditObjectType.User]: 'Tài khoản người dùng',
  [EAuditObjectType.Session]: 'Phiên đăng nhập',
  [EAuditObjectType.Company]: 'Pháp nhân',
  [EAuditObjectType.CompanyDualRoleEvidence]: 'Văn bản cho phép kiêm nhiệm',
  [EAuditObjectType.Role]: 'Vai trò',
  [EAuditObjectType.RolePermission]: 'Ô quyền của vai trò',
  [EAuditObjectType.UserCompanyRole]: 'Vai trò của người dùng',
  [EAuditObjectType.Department]: 'Phòng ban',
  [EAuditObjectType.Employee]: 'Hồ sơ nhân viên',
  [EAuditObjectType.PayrollAccountRequest]: 'Đề nghị đổi tài khoản nhận lương',
  [EAuditObjectType.Partner]: 'Đối tác',
  [EAuditObjectType.PartnerAlias]: 'Tên gọi khác',
  [EAuditObjectType.PartnerCodeChange]: 'Yêu cầu đổi mã',
  [EAuditObjectType.PartnerGroup]: 'Nhóm đối tác',
  [EAuditObjectType.PartnerBankAccount]: 'Tài khoản ngân hàng của đối tác',
  [EAuditObjectType.PartnerImport]: 'Lượt nhập đối tác',
  [EAuditObjectType.PartnerMergeSuggestion]: 'Gợi ý gộp đối tác',
  [EAuditObjectType.PartnerCompanySetting]: 'Thiết lập đối tác theo pháp nhân',
  [EAuditObjectType.Account]: 'Tài khoản kế toán',
  [EAuditObjectType.JournalEntry]: 'Bút toán',
  [EAuditObjectType.JournalEntryAttachment]: 'Liên kết tệp',
  [EAuditObjectType.CashFlowLine]: 'Dòng lưu chuyển tiền',
  [EAuditObjectType.BalanceDiscrepancy]: 'Dòng chênh lệch số dư',
  [EAuditObjectType.BalanceReconciliationRun]: 'Lượt đối soát số dư',
  [EAuditObjectType.DocumentNumberSequence]: 'Dãy số chứng từ',
  [EAuditObjectType.PayrollImport]: 'Lượt nhập lương',
  [EAuditObjectType.MisaExport]: 'Lượt xuất sang MISA',
  [EAuditObjectType.FiscalYear]: 'Năm tài chính',
  [EAuditObjectType.AccountingPeriod]: 'Kỳ kế toán',
  [EAuditObjectType.MisaAccount]: 'Tài khoản MISA cũ',
  [EAuditObjectType.Currency]: 'Loại tiền',
  [EAuditObjectType.CashSource]: 'Nguồn tiền',
  [EAuditObjectType.ExpenseItem]: 'Hạng mục chi phí',
  [EAuditObjectType.Project]: 'Dự án',
  [EAuditObjectType.ProjectSubItem]: 'Hạng mục dự án',
  [EAuditObjectType.ApprovalRequest]: 'Yêu cầu xác nhận',
  [EAuditObjectType.AccountingRegulation]: 'Chế độ kế toán',
  [EAuditObjectType.AccountingPolicy]: 'Chính sách kế toán',
  [EAuditObjectType.ControlSetting]: 'Tham số kiểm soát',
  [EAuditObjectType.VoucherType]: 'Loại chứng từ',
  [EAuditObjectType.VoucherAttachmentRule]: 'Quy định tệp gốc của loại chứng từ',
  [EAuditObjectType.NumberingRule]: 'Quy tắc đánh số',
  [EAuditObjectType.SampleEntry]: 'Định khoản mẫu',
  [EAuditObjectType.DefaultAccount]: 'Tài khoản ngầm định',
  [EAuditObjectType.ReportLine]: 'Chỉ tiêu báo cáo',
  [EAuditObjectType.ReportLineAccount]: 'Tài khoản của chỉ tiêu báo cáo',
  [EAuditObjectType.CashFlowMapping]: 'Bảng nối lưu chuyển tiền',
  [EAuditObjectType.Screen]: 'Màn hình',
  [EAuditObjectType.ScheduledJob]: 'Việc chạy theo lịch',
  [EAuditObjectType.StoredFile]: 'Tệp đính kèm',
  [EAuditObjectType.LoginAttempt]: 'Lượt đăng nhập',
  [EAuditObjectType.AuditLog]: 'Nhật ký truy cập',
  [EAuditObjectType.FileLink]: 'Liên kết tệp',
};

/** The filters of the list; a filter left out filters nothing. */
export interface IAuditLogQuery {
  page?: number;
  limit?: number;
  /** First and last day included, `YYYY-MM-DD` in Vietnam time. Both are needed without `seq`. */
  from?: string;
  to?: string;
  /** A company id, or `AUDIT_SHARED_COMPANY`. */
  companyId?: string;
  /** A user id, or `AUDIT_SYSTEM_ACTOR`. */
  actorId?: string;
  module?: EAuditModule;
  action?: EAuditAction;
  objectType?: EAuditObjectType;
  /** The whole trace id. */
  traceId?: string;
  /** Part of the code or the name of the record. */
  subject?: string;
  /** The number of one line: every other filter is then left aside (filter 9). */
  seq?: string;
  source?: EAuditSource;
  sort?: EAuditLogSort;
  direction?: EAuditLogSortDirection;
}

/** One line of the list (UC-02 step 2). Its hash never leaves the backend. */
export interface IAuditLogRow {
  seq: number;
  occurredAt: string;
  companyId: string | null;
  /** `null`: "Dùng chung". */
  companyName: string | null;
  actorId: string | null;
  /** Who acted, or who ran the command under which document; `null`: "Hệ thống". */
  actorName: string | null;
  action: string;
  module: string | null;
  objectType: string;
  objectId: string | null;
  /** The code and the name of the record; `null` for a line about no record. */
  objectLabel: string | null;
}

export interface IAuditLogCompanyOption {
  id: string;
  name: string;
}

export interface IAuditLogActorOption {
  id: string;
  name: string;
  /** "Đã khóa". */
  isLocked: boolean;
}

/** What the boxes that read their choices offer (filters 2, 3 and 6). */
export interface IAuditLogFilterOptions {
  /** The companies where the viewer holds the View cell of FIN-21. */
  companies: IAuditLogCompanyOption[];
  /** The accounts of those companies: who holds a role there, or acted on their data. */
  actors: IAuditLogActorOption[];
  /** The kinds of record the log has a line about. */
  objectTypes: string[];
}

/** A value of the comparison table: a text, a number, a yes or no, or nothing. */
export type TAuditValue = string | number | boolean | null;

/** One field of the record, before and after the operation (UC-02 step 5). */
export interface IAuditValueRow {
  /** The technical name of the field: the screen shows the name its locale gives it. */
  key: string;
  before: TAuditValue;
  after: TAuditValue;
  /** The row is highlighted. */
  isChanged: boolean;
}

/** What "Mở bản ghi" does for the record of a line (UC-02 step 6, A3, A4). */
export const EAuditRecordAccess = {
  /** The record exists and the viewer may View its module: the button opens it. */
  Open: 'OPEN',
  /** A3: the viewer may not View it; the button is dimmed. */
  Forbidden: 'FORBIDDEN',
  /** A4: the record was deleted; no button, and a sentence says so. */
  Deleted: 'DELETED',
  /** The line is about no record, or about a kind that has no page: no button. */
  None: 'NONE',
} as const;

export type EAuditRecordAccess = (typeof EAuditRecordAccess)[keyof typeof EAuditRecordAccess];

/** `GET /audit-logs/:seq`: everything a line holds but its hash (UC-01, "Dữ liệu của một dòng nhật ký"). */
export interface IAuditLogDetail extends IAuditLogRow {
  /** Only on the lines about a user account (row 2a). */
  relatedCompanyNames: string[];
  ip: string | null;
  userAgent: string | null;
  traceId: string | null;
  source: EAuditSource;
  /**
   * The comparison table; `null` when the line has neither value (a login), and when the viewer
   * may not see them (`areValuesHidden`).
   */
  values: IAuditValueRow[] | null;
  /** E5: the viewer holds no View cell of the module of the line, where the line is judged. */
  areValuesHidden: boolean;
  recordAccess: EAuditRecordAccess;
}
