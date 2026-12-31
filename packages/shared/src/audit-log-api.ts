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

/** The actions whose badge warns (UC-02 step 2). */
export const AUDIT_WARNING_ACTIONS: readonly EAuditAction[] = [
  EAuditAction.Delete,
  EAuditAction.Cancel,
  EAuditAction.Reopen,
  EAuditAction.Rejected,
  EAuditAction.TempLock,
  EAuditAction.EmergencyLock,
];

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
