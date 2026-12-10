import {
  DEFAULT_ROLE_PERMISSIONS,
  EAuditModule,
  ECompanyRole,
  ERoleOptionBlock,
  findHardLock,
  PERMISSION_CATALOGUE,
  ROLE_ORIGINAL_NAMES,
} from '@finny/shared';

import { mindraFixture } from './fixtures';

import type {
  EPermissionAction,
  IAssignedRole,
  ICompanyRoles,
  IRoleMatrix,
  IRoleMatrixPage,
  IRoleMatrixPreview,
  IRoleOption,
} from '@finny/shared';

/** The nine roles of the "Gán vai trò" dialog, none greyed out but the director (3h). */
export const roleOptionsFixture: IRoleOption[] = Object.values(ECompanyRole).map((role) => ({
  role,
  name: ROLE_ORIGINAL_NAMES[role],
  block: role === ECompanyRole.Ceo ? ERoleOptionBlock.Ceo : null,
}));

export const managerRoleFixture: IAssignedRole = {
  role: ECompanyRole.Manager,
  name: ROLE_ORIGINAL_NAMES[ECompanyRole.Manager],
  assignedByName: 'Trần Đức Toàn',
  assignedAt: '2027-01-05T02:00:00.000Z',
  headOfDepartmentNames: [],
  canRemove: true,
};

/** The roles block of `userDetailFixture`: Manager at Mindra. */
export const companyRolesFixture: ICompanyRoles = {
  companyId: mindraFixture.id,
  companyCode: mindraFixture.code,
  companyName: mindraFixture.name,
  isCompanyActive: true,
  isDualRoleAllowed: true,
  roles: [managerRoleFixture],
  options: roleOptionsFixture.map((option) =>
    option.role === ECompanyRole.Manager ? { ...option, block: ERoleOptionBlock.Assigned } : option,
  ),
  assignBlock: null,
};

const ROLE_DESCRIPTIONS: Record<ECompanyRole, string> = {
  [ECompanyRole.Requester]: 'Người lập phiếu đề nghị thu, chi',
  [ECompanyRole.Accountant]: 'Người làm kế toán',
  [ECompanyRole.ChiefAccountant]: 'Người đứng đầu bộ phận kế toán',
  [ECompanyRole.Manager]: 'Quản lý cấp phòng ban',
  [ECompanyRole.Ceo]: 'Người điều hành pháp nhân',
  [ECompanyRole.CompanyAdmin]: 'Người quản lý tài khoản người dùng và phân quyền',
  [ECompanyRole.ReportViewer]: 'Người chỉ xem số liệu',
  [ECompanyRole.Cashier]: 'Người giữ quỹ tiền mặt',
  [ECompanyRole.Hr]: 'Người lo hồ sơ nhân viên',
};

export const roleMatrixPageFixture: IRoleMatrixPage = {
  roles: Object.values(ECompanyRole).map((role, index) => ({
    role,
    name: ROLE_ORIGINAL_NAMES[role],
    description: ROLE_DESCRIPTIONS[role],
    holderCount: index % 3,
  })),
  canEdit: true,
};

/** The matrix of `role` as Finny is set up (Bảng 4.11c), with its hard locks (Bảng 3.1a). */
export const composeRoleMatrixFixture = (role: ECompanyRole, version = 1): IRoleMatrix => ({
  role,
  version,
  cells: Object.values(EAuditModule).flatMap((module) =>
    PERMISSION_CATALOGUE[module].map((action: EPermissionAction) => {
      const lock = findHardLock(role, module, action);
      const isOn = DEFAULT_ROLE_PERMISSIONS[role][module]?.includes(action) ?? false;
      return { module, action, isOn: lock ? lock.isOn : isOn, hardLock: lock?.lock ?? null };
    }),
  ),
});

export const roleMatrixPreviewFixture: IRoleMatrixPreview = {
  switchedOn: [],
  switchedOff: [],
  affectedUserCount: 1,
};
