import {
  composePermissionCode,
  EAuditAction,
  EAuditModule,
  EPermissionAction,
  ERecordHistoryChange,
  ERecordHistoryField,
} from '@finny/shared';

import type { IRecordHistoryChange, IRecordHistoryEntry } from '@finny/shared';

import type { IPaginatedResponse } from '@/lib';

type TMilestoneFacts = Partial<
  Pick<
    IRecordHistoryEntry,
    'id' | 'occurredAt' | 'actorName' | 'action' | 'comparison' | 'isValueHidden'
  >
>;

/** One change of a milestone; what `overrides` leaves out is empty. */
export const composeHistoryChange = (
  overrides: Partial<IRecordHistoryChange> & Pick<IRecordHistoryChange, 'change'>,
): IRecordHistoryChange => ({
  field: null,
  before: null,
  after: null,
  parentName: null,
  followedCode: null,
  companyName: null,
  permissionCode: null,
  ...overrides,
});

/** A milestone of one change, told flat; what `overrides` leaves out is empty. */
export const composeHistoryEntry = ({
  id = '1',
  occurredAt = '2027-01-12T02:00:00.000Z',
  actorName = 'Quản trị viên',
  action = EAuditAction.Update,
  comparison = null,
  isValueHidden = false,
  ...change
}: TMilestoneFacts &
  Partial<IRecordHistoryChange> &
  Pick<IRecordHistoryChange, 'change'>): IRecordHistoryEntry => ({
  id,
  occurredAt,
  actorName,
  action,
  changes: isValueHidden ? [] : [composeHistoryChange(change)],
  comparison,
  isValueHidden,
});

/** How many rows a history shows at first and adds with "Xem thêm" (FIN-21 UC-03, A1). */
const PAGE_SIZE = 20;

/** The answer of a history route: page `page` of `items`, given newest first. */
export const composeHistoryPage = (
  items: IRecordHistoryEntry[],
  page = 1,
): IPaginatedResponse<IRecordHistoryEntry> => ({
  items: items
    .map((item, index) => ({ ...item, id: String(items.length - index) }))
    .slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
  meta: {
    page,
    limit: PAGE_SIZE,
    total: items.length,
    totalPages: Math.ceil(items.length / PAGE_SIZE),
  },
});

const {
  Created,
  Updated,
  Locked,
  EmergencyLocked,
  Unlocked,
  PasswordChanged,
  TemporaryPasswordIssued,
  TemporaryLockRemoved,
  RoleAssigned,
  RoleRemoved,
} = ERecordHistoryChange;

/** The history of `userDetailFixture`, every kind of row in it, newest first. */
export const userHistoryFixture = composeHistoryPage([
  composeHistoryEntry({ change: RoleRemoved, before: 'Nhân sự', companyName: 'Mindra' }),
  composeHistoryEntry({
    change: RoleAssigned,
    after: 'Thủ quỹ tiền mặt (Thủ quỹ)',
    companyName: 'Mindra',
  }),
  composeHistoryEntry({ change: PasswordChanged, actorName: 'Trưởng bộ phận QC' }),
  composeHistoryEntry({ change: TemporaryPasswordIssued }),
  composeHistoryEntry({ change: TemporaryLockRemoved }),
  composeHistoryEntry({ change: Unlocked }),
  composeHistoryEntry({ change: EmergencyLocked, actorName: 'Giám đốc Mindra' }),
  composeHistoryEntry({ change: Locked, actorName: null }),
  composeHistoryEntry({
    change: Updated,
    field: ERecordHistoryField.DefaultCompany,
    before: 'Hoàn Long',
    after: 'Mindra',
  }),
  composeHistoryEntry({
    change: Updated,
    field: ERecordHistoryField.Phone,
    after: '0912 345 678',
  }),
  composeHistoryEntry({
    change: Updated,
    field: ERecordHistoryField.Email,
    before: 'cu@mindra.vn',
    after: 'qc@mindra.vn',
  }),
  composeHistoryEntry({
    change: Updated,
    field: ERecordHistoryField.Name,
    before: 'QC',
    after: 'Trưởng bộ phận QC',
  }),
  composeHistoryEntry({
    change: Created,
    after: 'QC · cu@mindra.vn',
    actorName: null,
    occurredAt: '2027-01-04T17:05:00.000Z',
  }),
]);

/** The history of a role: a cell on, a cell off, a new description and a new name. */
export const roleHistoryFixture = composeHistoryPage([
  composeHistoryEntry({
    change: ERecordHistoryChange.PermissionChanged,
    permissionCode: composePermissionCode(EAuditModule.Fin04, EPermissionAction.Create),
    before: false,
    after: true,
  }),
  composeHistoryEntry({
    change: ERecordHistoryChange.PermissionChanged,
    permissionCode: composePermissionCode(EAuditModule.Fin21, EPermissionAction.View),
    before: true,
    after: false,
  }),
  composeHistoryEntry({
    change: Updated,
    field: ERecordHistoryField.Description,
    before: 'Người làm kế toán',
  }),
  composeHistoryEntry({
    change: Updated,
    field: ERecordHistoryField.Name,
    before: 'Kế toán',
    after: 'Kế toán viên',
  }),
]);
