import {
  AUDIT_ACTION_SORT_NAMES,
  AUDIT_MODULE_SORT_NAMES,
  AUDIT_OBJECT_TYPE_SORT_NAMES,
  EAuditObjectType,
  EAuditScreen,
  EAuditSource,
  IAuditLogQuery,
} from '@finny/shared';
import { BUSINESS_TIME_ZONE, formatDay } from '../../common/rules/calendar';
import { composeValueLines, fitCell, guardCellText } from './audit-export-cell.rules';

/**
 * The sheet of the audit log export (FIN-21 UC-04 steps 4 and 5): its head, its columns and one
 * row a line. The file is in Vietnamese whatever the language of the screen (decided by the owner,
 * 31/12/2026); its names are those the list is sorted by, which the screen shows too.
 */

type TCell = string | number;

/** A line as the export writes it: what the screen shows of it, and its values already masked. */
export interface IExportLine {
  seq: number;
  occurredAt: Date;
  /** `null`: "Dùng chung". */
  companyName: string | null;
  /** Who acted, or who ran the command under which document; `null`: "Hệ thống". */
  actorName: string | null;
  action: string;
  module: string | null;
  objectType: string;
  objectLabel: string | null;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  /** A2: the exporter may not View the module of the line. */
  areValuesHidden: boolean;
  ip: string | null;
  userAgent: string | null;
  traceId: string | null;
  source: string;
}

/** The columns of the screen, the line number after the time, no hash (decided 31/12/2026). */
export const AUDIT_EXPORT_COLUMNS: readonly string[] = [
  'Thời điểm',
  'Số thứ tự',
  'Pháp nhân',
  'Người thao tác',
  'Thao tác',
  'Phân hệ',
  'Loại đối tượng',
  'Bản ghi bị tác động',
  'Giá trị trước',
  'Giá trị sau',
  'Địa chỉ IP',
  'Trình duyệt, thiết bị',
  'Mã truy vết',
  'Nguồn',
];

const SHARED_COMPANY_NAME = 'Dùng chung';
const SYSTEM_ACTOR_NAME = 'Hệ thống';

/** Row 13 of "Dữ liệu của một dòng nhật ký". */
const SOURCE_NAMES: Record<EAuditSource, string> = {
  [EAuditSource.User]: 'Người dùng thao tác',
  [EAuditSource.Setup]: 'Cài đặt',
  [EAuditSource.Schedule]: 'Việc chạy theo lịch',
  [EAuditSource.AdminCommand]: 'Lệnh quản trị dựng sẵn',
  [EAuditSource.BackupRestore]: 'Khôi phục sao lưu',
};

/** The screens and reports an export or a print line names, as their own page titles them. */
const SCREEN_NAMES: Record<EAuditScreen, string> = {
  [EAuditScreen.AccessReview]: 'Rà soát quyền truy cập',
  [EAuditScreen.Accounts]: 'Hệ thống tài khoản',
  [EAuditScreen.MisaAccounts]: 'Bảng tra tài khoản MISA cũ',
  [EAuditScreen.Partners]: 'Danh bạ đối tác',
  [EAuditScreen.AccountLedger]: 'Sổ cái',
  [EAuditScreen.TrialBalance]: 'Bảng cân đối số phát sinh',
  [EAuditScreen.PartyBalances]: 'Số dư theo đối tượng',
  [EAuditScreen.AuditLog]: 'Nhật ký truy cập',
};

const nameIn = (names: Readonly<Record<string, string>>, code: string | null): string =>
  code === null ? '' : (names[code] ?? code);

const momentFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: BUSINESS_TIME_ZONE,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

/** `06/01/2027 08:05:12`, in Viet Nam (row 1 of "Dữ liệu của một dòng nhật ký"). */
const formatMoment = (moment: Date): string => momentFormat.format(moment).replace(', ', ' ');

/** "Màn hình" with the screen the line names, when it names one. */
const showObjectType = ({ objectType, after }: IExportLine): string => {
  const name = nameIn(AUDIT_OBJECT_TYPE_SORT_NAMES, objectType);
  const screen = objectType === EAuditObjectType.Screen ? after?.screen : undefined;
  return typeof screen === 'string' ? `${name}: ${nameIn(SCREEN_NAMES, screen)}` : name;
};

/**
 * Until the BA answers issue #131 and the screen has its names: a field goes by the name the line
 * stores it under.
 */
const nameOfField = (key: string): string => key;

const showValues = (line: IExportLine, values: Record<string, unknown> | null): string =>
  line.areValuesHidden ? '' : guardCellText(fitCell(composeValueLines(values, nameOfField)));

export const composeExportRow = (line: IExportLine): TCell[] => [
  formatMoment(line.occurredAt),
  line.seq,
  guardCellText(line.companyName ?? SHARED_COMPANY_NAME),
  guardCellText(line.actorName ?? SYSTEM_ACTOR_NAME),
  nameIn(AUDIT_ACTION_SORT_NAMES, line.action),
  nameIn(AUDIT_MODULE_SORT_NAMES, line.module),
  showObjectType(line),
  guardCellText(line.objectLabel),
  showValues(line, line.before),
  showValues(line, line.after),
  guardCellText(line.ip),
  guardCellText(line.userAgent),
  guardCellText(line.traceId),
  nameIn(SOURCE_NAMES, line.source),
];

export interface IFilterLabel {
  label: string;
  value: string;
}

export interface IExportHead {
  filters: readonly IFilterLabel[];
  exportedBy: string;
  exportedAt: Date;
  rowCount: number;
  minSeq: number;
  maxSeq: number;
}

/** The rows above the table (UC-04 step 5), down to the names of the columns. */
export const composeExportHeadRows = (head: IExportHead): TCell[][] => [
  ['Nhật ký truy cập'],
  ['Điều kiện lọc'],
  ...head.filters.map(({ label, value }) => [label, guardCellText(value)]),
  ['Người xuất', guardCellText(head.exportedBy)],
  ['Thời điểm xuất', formatMoment(head.exportedAt)],
  ['Số dòng', head.rowCount],
  ['Số thứ tự nhỏ nhất', head.minSeq],
  ['Số thứ tự lớn nhất', head.maxSeq],
  [],
  [...AUDIT_EXPORT_COLUMNS],
];

const labelOf = (label: string, value: string | undefined): IFilterLabel[] =>
  value === undefined || value === '' ? [] : [{ label, value }];

/**
 * The filters the file was made under, each as the screen names it. A line number leaves every
 * other filter aside (filter 9).
 */
export const composeFilterLabels = (
  query: IAuditLogQuery,
  names: { companyName?: string; actorName?: string },
): IFilterLabel[] => {
  if (query.seq !== undefined) {
    return [{ label: 'Số thứ tự', value: String(BigInt(query.seq)) }];
  }
  return [
    ...labelOf('Từ ngày', query.from && formatDay(query.from)),
    ...labelOf('Đến ngày', query.to && formatDay(query.to)),
    ...labelOf('Pháp nhân', query.companyId && names.companyName),
    ...labelOf('Người thao tác', query.actorId && names.actorName),
    ...labelOf('Phân hệ', query.module && nameIn(AUDIT_MODULE_SORT_NAMES, query.module)),
    ...labelOf('Thao tác', query.action && nameIn(AUDIT_ACTION_SORT_NAMES, query.action)),
    ...labelOf(
      'Loại đối tượng',
      query.objectType && nameIn(AUDIT_OBJECT_TYPE_SORT_NAMES, query.objectType),
    ),
    ...labelOf('Mã truy vết', query.traceId),
    ...labelOf('Bản ghi bị tác động', query.subject?.trim()),
    ...labelOf('Nguồn', query.source && nameIn(SOURCE_NAMES, query.source)),
  ];
};

const dayInName = (day: string): string => formatDay(day).replaceAll('/', '-');

/** In English, as the owner decided (31/12/2026): `Audit log 06-01-2027 to 12-01-2027.xlsx`. */
export const composeExportFileName = ({ seq, from, to }: IAuditLogQuery): string =>
  seq !== undefined || !from || !to
    ? `Audit log no. ${String(BigInt(seq ?? '0'))}.xlsx`
    : `Audit log ${dayInName(from)} to ${dayInName(to)}.xlsx`;
