import {
  composePermissionCode,
  EAttentionNote,
  EAuditModule,
  ECompanyRole,
  EEmployeeStatus,
  ELoginAttemptResult,
  ELoginMethod,
  EPermissionAction,
  ERecordHistoryChange,
  ERecordHistoryField,
  EReviewAccountStatus,
  ESessionDevice,
  ESessionState,
} from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { answerReads } from './fin02-backend';
import { press, typeIn } from './fin02-forms';
import {
  employeeDetailFixture,
  employeeFormOptionsFixture,
  employeeListRowFixture,
  pendingApprovalFixture,
} from './msw/employee-fixtures';
import { entryImportCheckRefFixture, madeEntryImportFixture } from './msw/entry-import-fixtures';
import {
  companyCreateOptionsFixture,
  companyDetailFixture,
  companyEditOptionsFixture,
  companyPageFixture,
  createdUserFixture,
  departmentFormOptionsFixture,
  departmentTreeFixture,
  hoanLongFixture,
  myProfileFixture,
  userDetailFixture,
  userPageFixture,
} from './msw/fixtures';
import { composeHistoryEntry, composeHistoryPage } from './msw/history-fixtures';
import { misaEntryDetailFixture } from './msw/misa-version-fixtures';
import { payrollAccountFixtures, payrollImportFixture } from './msw/payroll-import-fixtures';
import { companyRolesFixture, roleMatrixPageFixture } from './msw/role-fixtures';
import { server } from './msw/server';
import { FIN01_CELLS } from './session';

import type { IAccessReviewRow, IReviewLoginAttempt, IReviewSession } from '@finny/shared';

import type {
  IAppDialogScreen,
  IAppForm,
  IAppHistory,
  IAppOpener,
  IAppScreen,
  ILeadsAway,
} from './app-tables';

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

const COMPANY = `/system/companies/${companyDetailFixture.id}`;
const DEPARTMENTS = '/system/departments?department=d-qc';
const EMPLOYEES = '/system/employees';
const EMPLOYEE = `${EMPLOYEES}/${employeeDetailFixture.id}`;
const MISA_ENTRY = `/ledger/entries/${misaEntryDetailFixture.entry.id}/misa`;
const PAYROLL_IMPORTS = '/ledger/payroll-imports';
const ENTRY_IMPORTS = '/ledger/entry-imports';
const ENTRY_IMPORT_CHECK = `${ENTRY_IMPORTS}/checks/${entryImportCheckRefFixture.id}`;
const FIN13_CREATOR = [EPermissionAction.View, EPermissionAction.Create].map((action) =>
  composePermissionCode(EAuditModule.Fin13, action),
);

/** The records of Mindra: a list of one, its page, and what the form chooses from. */
export const serveEmployees = (overrides: object = {}): void => {
  answerReads({
    '/employees/:id': { ...employeeDetailFixture, ...overrides },
    '/employees/:id/payroll-requests': [],
  });
  // A fixed path goes before the one with a parameter.
  answerReads({
    '/employees/form-options': employeeFormOptionsFixture,
    '/employees/actions': { canCreate: true },
    '/employees': pageOf([employeeListRowFixture]),
  });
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
  {
    name: 'Pháp nhân',
    files: ['company/components/company-list.tsx'],
    route: '/system/companies',
    serve: () => answerReads({ '/companies': companyPageFixture }),
    reads: ['/companies'],
    shows: 'Công ty TNHH Mindra',
  },
  {
    name: 'Phòng ban',
    files: ['department/components/department-screen.tsx'],
    route: '/system/departments',
    serve: () => answerReads({ '/departments': departmentTreeFixture }),
    reads: ['/departments'],
    shows: 'Bộ phận Chiến lược',
  },
  {
    name: 'Nhân viên',
    files: ['employee/components/employee-list.tsx'],
    route: EMPLOYEES,
    serve: () => serveEmployees(),
    reads: ['/employees'],
    shows: 'NV012',
  },
  {
    name: 'Hồ sơ nhân viên',
    files: [],
    route: EMPLOYEE,
    serve: () => serveEmployees(),
    reads: ['/employees/:id'],
    shows: 'Trưởng bộ phận QC',
  },
  // X8: two pages with a dialog of their own over them.
  {
    name: 'Trang người dùng',
    files: [],
    route: `/system/users/${userDetailFixture.id}`,
    serve: () => answerReads({ '/users/:id': userDetailFixture }),
    reads: ['/users/:id'],
    shows: '0912 345 678',
  },
  {
    name: 'Trang pháp nhân',
    files: [],
    route: COMPANY,
    serve: () => answerReads({ '/companies/:id': companyDetailFixture }),
    reads: ['/companies/:id'],
    shows: companyDetailFixture.address ?? '',
  },
  {
    name: 'Vai trò theo pháp nhân',
    files: [],
    route: `/system/users/${userDetailFixture.id}`,
    serve: () => answerReads({ '/users/:id/company-roles': [companyRolesFixture] }),
    reads: ['/users/:id/company-roles'],
    shows: 'MDR · Mindra',
    ownFailure: true,
    isKeptWhenRefused: true,
  },
  {
    name: 'Đề nghị chờ tôi duyệt',
    files: [],
    route: '/system/payroll-approvals',
    serve: () =>
      answerReads({
        '/payroll-requests/pending-for-me': [pendingApprovalFixture],
        '/partner-code-changes/waiting-for-me': [],
      }),
    reads: ['/payroll-requests/pending-for-me', '/partner-code-changes/waiting-for-me'],
    shows: /NV012/,
    isKeptWhenRefused: true,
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

/** Every change history of FIN-01 (TC-06 R53, TC-07 R45, TC-08 R48, TC-09 R84). */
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
  files: ['record-history/components/history-panel.tsx'],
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

/** Every screen of FIN-01 that opens forms with "Lưu" (TC-08 E101). */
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
  {
    name: 'Trang pháp nhân',
    files: ['company/components/company-detail.tsx'],
    route: COMPANY,
    openFirst: async () => press('Sửa'),
    change: typeIn('Địa chỉ'),
    saved: companyDetailFixture,
  },
  {
    name: 'Phòng ban',
    files: [
      'department/components/department-screen.tsx',
      'department/components/department-actions.tsx',
    ],
    route: DEPARTMENTS,
    openFirst: async () => press('Sửa'),
    change: typeIn('Tên phòng ban'),
    saved: departmentTreeFixture.rows[0] ?? {},
    second: 'Thêm phòng ban',
  },
  {
    name: 'Hồ sơ nhân viên',
    files: ['employee/components/employee-detail.tsx'],
    route: EMPLOYEE,
    serve: () => serveEmployees(),
    openFirst: async () => press('Sửa'),
    change: typeIn('Chức danh'),
    saved: employeeDetailFixture,
    second: 'Ghi nhận nghỉ việc',
  },
].map((row) => ({ ...row, permissions: FIN01_CELLS }));

const FORMS: Omit<IAppForm, 'permissions'>[] = [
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
    // TC-08 H54.
    name: 'Gán vai trò',
    files: ['role/use-assign-roles-form.ts'],
    route: `/system/users/${userDetailFixture.id}`,
    open: async () => press('Gán vai trò'),
    change: async (form) =>
      userEvent.click(within(form).getByRole('checkbox', { name: 'Xem báo cáo' })),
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
    name: 'Thêm pháp nhân',
    files: ['company/components/create-company-dialog.tsx'],
    route: '/system/companies',
    open: async () => press('Thêm pháp nhân'),
    change: typeIn('Địa chỉ'),
  },
  {
    name: 'Sửa pháp nhân',
    files: ['company/components/edit-company-dialog.tsx'],
    route: COMPANY,
    open: async () => press('Sửa'),
    change: typeIn('Địa chỉ'),
  },
  {
    name: 'Tải tệp căn cứ',
    files: ['company/components/upload-evidence-dialog.tsx'],
    route: COMPANY,
    open: async () => press('Tải tệp căn cứ'),
    change: async (form) =>
      userEvent.upload(
        within(form).getByLabelText(/^Tệp căn cứ/),
        new File(['%PDF'], 'xac-nhan.pdf', { type: 'application/pdf' }),
      ),
  },
  {
    name: 'Thêm phòng ban',
    files: ['department/components/create-department-dialog.tsx'],
    route: DEPARTMENTS,
    open: async () => press('Thêm phòng ban'),
    change: typeIn('Tên phòng ban'),
  },
  {
    name: 'Sửa phòng ban',
    files: ['department/components/edit-department-dialog.tsx'],
    route: DEPARTMENTS,
    open: async () => press('Sửa'),
    change: typeIn('Tên phòng ban'),
  },
  {
    name: 'Thêm nhân viên',
    files: [
      'employee/components/employee-form-dialog.tsx',
      'employee/components/add-employee-gate.tsx',
    ],
    route: EMPLOYEES,
    serve: () => serveEmployees(),
    open: async () => press('Thêm nhân viên'),
    change: typeIn('Họ và tên'),
  },
  {
    name: 'Sửa hồ sơ nhân viên',
    files: ['employee/components/employee-form-dialog.tsx'],
    route: EMPLOYEE,
    serve: () => serveEmployees(),
    open: async () => press('Sửa'),
    change: typeIn('Chức danh'),
  },
  {
    name: 'Ghi nhận nghỉ việc',
    files: ['employee/components/resignation-dialog.tsx'],
    route: EMPLOYEE,
    serve: () => serveEmployees(),
    open: async () => press('Ghi nhận nghỉ việc'),
    change: typeIn('Ngày nghỉ việc', '20/01/2027'),
  },
  {
    name: 'Làm việc lại',
    files: ['employee/components/rehire-dialog.tsx'],
    route: EMPLOYEE,
    serve: () =>
      serveEmployees({
        status: EEmployeeStatus.Resigned,
        resignationDate: '2027-01-08',
        actions: {
          ...employeeDetailFixture.actions,
          canRecordResignation: false,
          canRehire: true,
        },
      }),
    open: async () => press('Làm việc lại'),
    change: typeIn('Ngày làm việc lại', '20/01/2027'),
  },
  {
    name: 'Đổi mật khẩu',
    files: ['profile/components/change-password-dialog.tsx'],
    route: '/profile',
    open: async () => press('Đổi mật khẩu'),
    change: typeIn('Mật khẩu mới'),
  },
];

/** Every dialog of FIN-01 with a form. */
export const FIN01_FORMS: IAppForm[] = FORMS.map((row) => ({
  ...row,
  permissions: FIN01_CELLS,
}));

const openerOf = (
  form: string,
  answers: Record<string, object>,
  title: string,
  rest: Partial<IAppOpener> = {},
): IAppOpener => {
  const row = FIN01_FORMS.find(({ name }) => name === form);
  if (!row) throw new Error(`No form ${form}`);
  return { ...row, answers, reads: Object.keys(answers), title, ...rest };
};

/** Every dialog of FIN-01 that reads before its form opens (TC-07 R44, TC-09 R87). */
export const FIN01_OPENERS: IAppOpener[] = [
  openerOf(
    'Sửa pháp nhân',
    { '/companies/:id/form-options': companyEditOptionsFixture },
    'Sửa pháp nhân MDR',
  ),
  openerOf(
    'Thêm pháp nhân',
    { '/companies/form-options': companyCreateOptionsFixture },
    'Thêm pháp nhân',
  ),
  openerOf(
    'Thêm phòng ban',
    { '/departments/form-options': departmentFormOptionsFixture },
    'Thêm phòng ban',
  ),
  openerOf(
    'Sửa phòng ban',
    { '/departments/:id/form-options': departmentFormOptionsFixture },
    'Sửa phòng ban QC',
  ),
  openerOf(
    'Thêm nhân viên',
    { '/employees/form-options': employeeFormOptionsFixture },
    'Thêm nhân viên',
    // The filters of the list choose from them too.
    { isReadByPage: true },
  ),
  openerOf(
    'Sửa hồ sơ nhân viên',
    { '/employees/form-options': employeeFormOptionsFixture },
    'Sửa hồ sơ NV012',
  ),
];

/** Picks the last option of a list. */
const chooseLast = async (label: string, form: HTMLElement): Promise<void> => {
  await userEvent.click(within(form).getByRole('combobox', { name: label }));
  const last = (await screen.findAllByRole('option')).at(-1);
  if (last) await userEvent.click(last);
};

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

/** Every form of FIN-01 whose save opens another page, and four of FIN-13. */
export const FIN01_LEADS_AWAY: ILeadsAway[] = [
  {
    name: 'Thêm người dùng',
    files: ['user/components/create-user-dialog.tsx', 'user/components/user-created-dialog.tsx'],
    route: '/system/users',
    permissions: FIN01_CELLS,
    fill: async () => {
      await press('Thêm người dùng');
      await userEvent.type(await screen.findByLabelText('Email'), 'qc@mindra.vn');
      await userEvent.type(screen.getByLabelText('Họ và tên'), 'Trưởng bộ phận QC');
      await press('Lưu');
      await screen.findByRole('dialog', { name: 'Đã thêm tài khoản' });
    },
    // The result of the save leads there (TC-06 H61).
    save: async () => press('Gán vai trò', await screen.findByRole('dialog')),
    lands: `/system/users/${createdUserFixture.id}`,
    focuses: 'Vai trò theo pháp nhân',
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
  {
    name: 'Thêm pháp nhân',
    files: ['company/components/create-company-dialog.tsx'],
    route: '/system/companies',
    permissions: FIN01_CELLS,
    fill: async () => {
      await press('Thêm pháp nhân');
      const form = await screen.findByRole('dialog');
      await typeIn('Mã pháp nhân', 'ABC')(form);
      await typeIn('Tên', 'Công ty ABC')(form);
      await typeIn('Mã số thuế', '0109876543')(form);
      await typeIn('Địa chỉ', '1 Tràng Tiền')(form);
      await typeIn(/^Tỷ lệ sở hữu/, '51')(form);
      await chooseLast('Công ty mẹ', form);
      await chooseLast('Người đại diện theo pháp luật', form);
    },
    save: async () => press('Lưu'),
    lands: COMPANY,
  },
  {
    name: 'Thêm nhân viên',
    files: ['employee/components/employee-form-dialog.tsx'],
    route: EMPLOYEES,
    permissions: FIN01_CELLS,
    serve: () => {
      serveEmployees();
      server.use(
        http.post('*/api/backend/employees', () =>
          HttpResponse.json(employeeDetailFixture, { status: 201 }),
        ),
      );
    },
    fill: async () => {
      await press('Thêm nhân viên');
      const form = await screen.findByRole('dialog');
      await waitFor(() => within(form).getByLabelText('Mã nhân viên'));
      await typeIn('Mã nhân viên', 'NV020')(form);
      await typeIn('Họ và tên', 'Hoàng Thị Lụa')(form);
      await typeIn('Chức danh', 'Kế toán')(form);
      await typeIn('Số CCCD', '001085012345')(form);
      await chooseLast('Phòng ban', form);
    },
    save: async () => press('Lưu'),
    lands: EMPLOYEE,
  },
  {
    name: 'Sửa bút toán ở version MISA',
    files: ['misa-version/components/edit-misa-entry-form.tsx'],
    route: `${MISA_ENTRY}/edit`,
    permissions: [EPermissionAction.View, EPermissionAction.AmendPosted].map((action) =>
      composePermissionCode(EAuditModule.Fin13, action),
    ),
    serve: () => answerReads({ '/accounts': [] }),
    fill: async () =>
      userEvent.type(await screen.findByRole('textbox', { name: 'Diễn giải' }), ' (đã sửa)'),
    save: async () => press('Lưu'),
    lands: MISA_ENTRY,
  },
  {
    name: 'Nhập bảng lương',
    files: ['payroll-import/use-import-payroll-form.ts'],
    route: PAYROLL_IMPORTS,
    permissions: [EPermissionAction.View, EPermissionAction.Create].map((action) =>
      composePermissionCode(EAuditModule.Fin13, action),
    ),
    serve: () => answerReads({ '/accounts': payrollAccountFixtures }),
    fill: async () => {
      await press('Nhập bảng lương');
      await userEvent.type(await screen.findByRole('textbox', { name: 'Tháng lương' }), '09/2026');
      await userEvent.upload(
        screen.getByLabelText(/^Tệp Excel/),
        new File(['PK'], 'bang-luong-09-2026.xlsx'),
      );
    },
    save: async () => press('Nhập'),
    lands: `${PAYROLL_IMPORTS}/${payrollImportFixture.id}`,
  },
  {
    name: 'Nhập bút toán',
    files: ['entry-import/use-import-entries-form.ts'],
    route: ENTRY_IMPORTS,
    permissions: FIN13_CREATOR,
    fill: async () => {
      await press('Nhập bút toán');
      await userEvent.upload(
        await screen.findByLabelText(/^Tệp Excel/),
        new File(['PK'], entryImportCheckRefFixture.fileName),
      );
    },
    save: async () => press('Nhập'),
    lands: ENTRY_IMPORT_CHECK,
  },
  {
    name: 'Lập bút toán Nháp',
    files: ['entry-import/components/entry-check-view.tsx', 'entry-import/use-make-drafts.ts'],
    route: ENTRY_IMPORT_CHECK,
    permissions: FIN13_CREATOR,
    fill: async () => {
      await userEvent.click(
        await screen.findByRole('radio', { name: /^Gộp vào bút toán Nháp đó/ }),
      );
      // The file is checked again with the choice first.
      await waitFor(() => {
        const button = screen.getByRole<HTMLButtonElement>('button', { name: 'Lập bút toán Nháp' });
        if (button.disabled) throw new Error('the file is still being checked');
      });
    },
    save: async () => press('Lập bút toán Nháp'),
    lands: `${ENTRY_IMPORTS}/${madeEntryImportFixture.id}`,
  },
];
