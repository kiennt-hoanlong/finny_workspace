import {
  EAttentionNote,
  ECompanyRole,
  ELoginAttemptResult,
  ELoginMethod,
  ERecordHistoryChange,
  ERecordHistoryField,
  EReviewAccountStatus,
  ESessionDevice,
  ESessionState,
} from '@finny/shared';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { answerReads } from './fin02-backend';
import { press, typeIn } from './fin02-forms';
import { employeeDetailFixture } from './msw/employee-fixtures';
import {
  companyDetailFixture,
  createdUserFixture,
  hoanLongFixture,
  myProfileFixture,
  userDetailFixture,
  userPageFixture,
} from './msw/fixtures';
import { composeHistoryEntry, composeHistoryPage } from './msw/history-fixtures';
import { roleMatrixPageFixture } from './msw/role-fixtures';
import { server } from './msw/server';
import { FIN01_CELLS } from './session';

import type { IAccessReviewRow, IReviewLoginAttempt, IReviewSession } from '@finny/shared';

import type { IAppDialogScreen, IAppForm, IAppHistory, IAppScreen, ILeadsAway } from './app-tables';

const pageOf = <T>(items: T[]) => ({
  items,
  meta: { page: 1, limit: 50, total: items.length, totalPages: 1 },
});

const REVIEW_ROW: IAccessReviewRow = {
  key: 'a-1',
  userId: 'u-qc',
  userName: 'Thành Be',
  accountStatus: EReviewAccountStatus.Locked,
  companyId: hoanLongFixture.id,
  companyName: hoanLongFixture.name,
  role: ECompanyRole.Requester,
  roleName: 'Người lập phiếu',
  employeeLabel: null,
  cashSourceLabel: null,
  assignedByName: 'Trung Anh',
  assignedAt: '2027-01-05T02:00:00.000Z',
  notes: [EAttentionNote.LockedWithRoles],
};

const LOGIN_ATTEMPT: IReviewLoginAttempt = {
  id: 'a-1',
  attemptedAt: '2027-01-12T02:05:41.000Z',
  emailInput: 'ghost@mindra.vn',
  userName: null,
  method: ELoginMethod.Password,
  result: ELoginAttemptResult.Failed,
  failureReason: 'UNKNOWN_EMAIL',
  ip: '42.118.5.201',
};

/** The session the viewer works in: ending it is asked about first. */
export const OWN_REVIEW_SESSION: IReviewSession = {
  id: 's-me',
  userId: 'u-me',
  userName: 'Trung Anh',
  device: ESessionDevice.Computer,
  browser: null,
  ip: '27.72.55.14',
  workingCompanyName: null,
  startedAt: '2027-01-11T15:15:00.000Z',
  lastActivityAt: '2027-01-12T01:48:00.000Z',
  endsBy: '2027-01-12T02:18:00.000Z',
  state: ESessionState.Open,
  isCurrent: true,
  canEnd: true,
};

/** Every screen of FIN-01 that shows what it read (TC-05 R20, TC-06 R52, TC-08 R47). */
export const FIN01_SCREENS: IAppScreen[] = [
  {
    name: 'Người dùng',
    files: ['user/components/user-list.tsx'],
    route: '/system/users',
    serve: () => answerReads({ '/users': userPageFixture }),
    reads: ['/users'],
    shows: 'qc@mindra.vn',
  },
  {
    name: 'Rà soát quyền',
    files: ['access-review/components/access-review-list.tsx'],
    route: '/system/access-review',
    serve: () =>
      answerReads({
        '/access-review/filters': { companies: [], roles: [] },
        '/access-review': pageOf([REVIEW_ROW]),
      }),
    reads: ['/access-review'],
    shows: 'Thành Be',
  },
  {
    name: 'Phiên đăng nhập',
    files: ['access-review/components/session-list.tsx'],
    route: '/system/sessions',
    serve: () =>
      answerReads({
        '/access-review/sessions/filters': { users: [] },
        '/access-review/sessions': pageOf([OWN_REVIEW_SESSION]),
      }),
    reads: ['/access-review/sessions'],
    shows: /Trung Anh/,
  },
  {
    name: 'Lượt đăng nhập',
    files: ['access-review/components/login-attempt-list.tsx'],
    route: '/system/sessions?tab=attempts',
    serve: () => answerReads({ '/access-review/login-attempts': pageOf([LOGIN_ATTEMPT]) }),
    reads: ['/access-review/login-attempts'],
    shows: 'ghost@mindra.vn',
  },
  {
    name: 'Hồ sơ của tôi',
    files: ['profile/components/my-profile.tsx'],
    route: '/profile',
    serve: () => answerReads({ '/me/profile': myProfileFixture }),
    reads: ['/me/profile'],
    shows: 'QC Lead',
  },
].map((row) => ({ ...row, permissions: FIN01_CELLS }));

/** One change, told apart by the name it gave. */
export const HISTORY_ROW = 'Tên mới trong lịch sử';
const ONE_CHANGE = composeHistoryPage([
  composeHistoryEntry({
    change: ERecordHistoryChange.Updated,
    field: ERecordHistoryField.Name,
    after: HISTORY_ROW,
  }),
]);
const HISTORY = 'Lịch sử thay đổi';
const openTab = async (): Promise<void> =>
  userEvent.click(await screen.findByRole('tab', { name: HISTORY }));

/** Every change history of FIN-01 (TC-06 R53, TC-07 R44, TC-08 R48, TC-09 R84). */
export const FIN01_HISTORIES: IAppHistory[] = [
  {
    name: 'người dùng',
    route: `/system/users/${userDetailFixture.id}`,
    read: '/users/:id/history',
    open: openTab,
  },
  {
    name: 'vai trò',
    route: '/system/roles',
    read: '/roles/:role/history',
    open: async () => press(HISTORY),
  },
  {
    name: 'nhân viên',
    route: `/system/employees/${employeeDetailFixture.id}`,
    read: '/employees/:id/history',
    open: openTab,
  },
  {
    name: 'pháp nhân',
    route: `/system/companies/${companyDetailFixture.id}`,
    read: '/companies/:id/history',
    open: openTab,
  },
  {
    name: 'phòng ban',
    route: '/system/departments?department=d-qc',
    read: '/departments/:id/history',
    open: async () => press(HISTORY),
  },
].map((row) => ({
  ...row,
  files: ['record-history/components/record-history-panel.tsx'],
  permissions: FIN01_CELLS,
  serve: () =>
    answerReads({
      '/employees/:id': employeeDetailFixture,
      '/employees/:id/payroll-requests': [],
      [row.read]: ONE_CHANGE,
    }),
}));

/** "Vai trò và quyền" as an administrator at the root company sees it (QT-32). */
export const serveEditableRoles = (): void =>
  answerReads({ '/roles': { ...roleMatrixPageFixture, canEdit: true } });

/** Every screen of FIN-01 that opens forms with "Lưu" (TC-08 E99). */
export const FIN01_DIALOG_SCREENS: IAppDialogScreen[] = [
  {
    name: 'Vai trò và quyền',
    files: ['role/components/role-actions.tsx'],
    route: '/system/roles',
    serve: serveEditableRoles,
    openFirst: async () => press('Sửa'),
    change: typeIn('Tên vai trò'),
    saved: null,
    said: /^Đã lưu vai trò/,
  },
].map((row) => ({ ...row, permissions: FIN01_CELLS }));

/** Every dialog of FIN-01 with a form. */
export const FIN01_FORMS: IAppForm[] = [
  {
    name: 'Thêm người dùng',
    files: ['user/components/create-user-dialog.tsx'],
    route: '/system/users',
    open: async () => press('Thêm người dùng'),
    change: typeIn('Email', 'qc@mindra.vn'),
  },
  {
    name: 'Sửa người dùng',
    files: ['user/components/edit-user-dialog.tsx'],
    route: `/system/users/${userDetailFixture.id}`,
    serve: () =>
      answerReads({
        '/users/:id': {
          ...userDetailFixture,
          actions: { ...userDetailFixture.actions, canEdit: true },
        },
      }),
    open: async () => press('Sửa'),
    change: typeIn('Số điện thoại'),
  },
  {
    name: 'Sửa vai trò',
    files: ['role/components/edit-role-dialog.tsx'],
    route: '/system/roles',
    serve: serveEditableRoles,
    open: async () => press('Sửa'),
    change: typeIn('Tên vai trò'),
  },
  {
    name: 'Đề nghị đổi tài khoản nhận lương',
    files: ['payroll-request/components/payroll-request-dialog.tsx'],
    route: '/profile',
    open: async () => press('Đề nghị đổi'),
    change: typeIn('Số tài khoản'),
  },
  {
    name: 'Đổi mật khẩu',
    files: ['profile/components/change-password-dialog.tsx'],
    route: '/profile',
    open: async () => press('Đổi mật khẩu'),
    change: typeIn('Mật khẩu mới'),
  },
].map((row) => ({ ...row, permissions: FIN01_CELLS }));

const fillPasswords = async (): Promise<void> => {
  await userEvent.type(await screen.findByLabelText('Mật khẩu hiện tại'), 'old-password1');
  await userEvent.type(screen.getByLabelText('Mật khẩu mới'), 'new-password1');
  await userEvent.type(screen.getByLabelText('Nhập lại mật khẩu mới'), 'new-password1');
};

/** A change of password ends every session: the login page opens. */
const PASSWORD_CHANGE = {
  permissions: FIN01_CELLS,
  serve: (): void =>
    server.use(
      http.post('*/api/auth/change-password', () => new HttpResponse(null, { status: 204 })),
    ),
  lands: '/login',
};

/** Every form of FIN-01 whose save opens another page. */
export const FIN01_LEADS_AWAY: ILeadsAway[] = [
  {
    name: 'Thêm người dùng',
    files: ['user/components/create-user-dialog.tsx'],
    route: '/system/users',
    permissions: FIN01_CELLS,
    fill: async () => {
      await press('Thêm người dùng');
      await userEvent.type(await screen.findByLabelText('Email'), 'qc@mindra.vn');
      await userEvent.type(screen.getByLabelText('Họ và tên'), 'Trưởng bộ phận QC');
    },
    save: async () => press('Lưu'),
    lands: `/system/users/${createdUserFixture.id}`,
  },
  {
    ...PASSWORD_CHANGE,
    name: 'Đổi mật khẩu, từ Hồ sơ của tôi',
    files: ['profile/components/change-password-dialog.tsx'],
    route: '/profile',
    fill: async () => {
      await press('Đổi mật khẩu');
      await fillPasswords();
    },
    // The profile under it has a "Lưu" too.
    save: async () => press('Lưu', await screen.findByRole('dialog')),
  },
  {
    ...PASSWORD_CHANGE,
    name: 'Đổi mật khẩu tạm',
    files: ['auth/components/change-password-form.tsx'],
    route: '/change-password',
    user: { mustChangePassword: true },
    fill: fillPasswords,
    save: async () => press('Lưu'),
  },
];
