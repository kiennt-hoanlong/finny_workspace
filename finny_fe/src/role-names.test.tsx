import {
  composePermissionCode,
  EAuditModule,
  ECompanyRole,
  EPermissionAction,
  EReviewAccountStatus,
  ROLE_ORIGINAL_NAMES,
  ROLE_SEEDED_DESCRIPTIONS,
} from '@finny/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { I18nProvider } from '@/i18n';
import {
  companyRolesFixture,
  mindraFixture,
  myProfileFixture,
  roleMatrixPageFixture,
  server,
  sessionUserFixture,
  stubModalDialogs,
  stubViewportWidth,
  userListItemFixture,
  userPageFixture,
} from '@/test-utils';
import { ToastProvider } from '@mindra-ui';

import { routes } from './router';

import type { IAccessReviewRow } from '@finny/shared';

/** The accountant role as an administrator renamed it: the same words in both languages. */
const RENAMED = 'Kế toán viên';

const reviewRow: IAccessReviewRow = {
  key: 'a-1',
  userId: 'u-qc',
  userName: 'Thành Be',
  accountStatus: EReviewAccountStatus.Active,
  companyId: mindraFixture.id,
  companyName: mindraFixture.name,
  role: ECompanyRole.Requester,
  roleName: ROLE_ORIGINAL_NAMES.REQUESTER,
  employeeLabel: null,
  cashSourceLabel: null,
  assignedByName: 'Trung Anh',
  assignedAt: '2027-01-05T02:00:00.000Z',
  notes: [],
  isRoleWithoutScreen: false,
};

const renderApp = (route: string, locale: 'vi' | 'en'): void => {
  window.history.replaceState(null, '', route);
  stubViewportWidth(1440);
  server.use(
    http.get('*/api/backend/auth/me', () =>
      HttpResponse.json({
        ...sessionUserFixture,
        activeCompany: mindraFixture,
        permissions: [composePermissionCode(EAuditModule.Fin01, EPermissionAction.View)],
      }),
    ),
  );
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <I18nProvider locale={locale}>
        <ToastProvider>
          <RouterProvider router={createMemoryRouter(routes, { initialEntries: [route] })} />
        </ToastProvider>
      </I18nProvider>
    </QueryClientProvider>,
  );
};

/** A filter is disabled until its options are read, which may be after the list. */
const openFilter = async (name: string): Promise<void> => {
  const field = screen.getByRole('combobox', { name });
  await waitFor(() => expect(field).toBeEnabled());
  await userEvent.click(field);
};

const press = async (name: string) => userEvent.click(await screen.findByRole('button', { name }));

/** The nine names and what the roles are for, in each language. */
const WORDS = {
  vi: {
    names: ROLE_ORIGINAL_NAMES,
    descriptions: ROLE_SEEDED_DESCRIPTIONS,
    roles: 'Vai trò',
    edit: 'Sửa',
    editTitle: 'Sửa vai trò Người lập phiếu',
    editName: 'Tên vai trò',
    editDone: 'Đã lưu vai trò Người lập phiếu',
    history: 'Lịch sử thay đổi',
    historyTitle: 'Lịch sử thay đổi · Người lập phiếu',
    assign: 'Gán vai trò',
    remove: 'Gỡ vai trò Quản lý',
    removeQuestion: /^Gỡ vai trò Quản lý của/,
    removed: 'Nhân sự tại Mindra',
    assigned: 'Thủ quỹ tiền mặt (Thủ quỹ) tại Mindra',
    listRoles: 'Quản lý, Kế toán viên',
    userFilter: 'Lọc theo vai trò',
    reviewFilter: 'Vai trò',
    managers: 'Vai trò: Quản lý',
    save: 'Lưu',
    passwordField: 'Mật khẩu hiện tại',
    dualRole: /giữ cả hai việc Kế toán trưởng và Thủ quỹ,/,
    assignAnyway: 'Vẫn gán',
    assignDone:
      'Đã gán vai trò Kế toán trưởng, Thủ quỹ cho Trưởng bộ phận QC tại Mindra. Người này đã bị đăng xuất khỏi mọi thiết bị',
    removeSubmit: 'Gỡ',
    confirmPassword: 'Xác nhận',
    removeDone: 'Đã gỡ vai trò Quản lý của Trưởng bộ phận QC tại Mindra',
    leave: 'Dữ liệu chưa lưu sẽ mất. Vẫn rời đi?',
    stay: 'Ở lại',
    preview: 'Lưu quyền của vai trò Người lập phiếu',
    deed: /Gán vai trò Kế toán trưởng/,
  },
  en: {
    names: {
      REQUESTER: 'Requester',
      ACCOUNTANT: 'Accountant',
      CHIEF_ACCOUNTANT: 'Chief accountant',
      MANAGER: 'Manager',
      CEO: 'CEO',
      COMPANY_ADMIN: 'Administrator',
      REPORT_VIEWER: 'Report viewer',
      CASHIER: 'Cashier',
      HR: 'HR',
    },
    descriptions: {
      REQUESTER: 'Prepares receipt and payment requests',
      ACCOUNTANT: 'Does the accounting work',
      CHIEF_ACCOUNTANT: 'Heads the accounting department',
      MANAGER: 'Manages a department',
      CEO: 'Runs the company',
      COMPANY_ADMIN: 'Manages user accounts and permissions',
      REPORT_VIEWER: 'Only views the figures',
      CASHIER: 'Keeps the cash fund',
      HR: 'Looks after the employee records',
    },
    roles: 'Roles',
    edit: 'Edit',
    editTitle: 'Edit role Requester',
    editName: 'Role name',
    editDone: 'Saved the role Requester',
    history: 'Change history',
    historyTitle: 'Change history · Requester',
    assign: 'Assign roles',
    remove: 'Remove the role Manager',
    removeQuestion: /^Remove the role Manager of/,
    removed: 'HR at Mindra',
    assigned: 'Thủ quỹ tiền mặt (Cashier) at Mindra',
    listRoles: 'Manager, Kế toán viên',
    userFilter: 'Filter by role',
    reviewFilter: 'Role',
    managers: 'Role: Manager',
    save: 'Save',
    passwordField: 'Current password',
    dualRole: /hold both Chief accountant and Cashier,/,
    assignAnyway: 'Assign anyway',
    assignDone:
      'Assigned the role Chief accountant, Cashier to Trưởng bộ phận QC at Mindra. This person has been signed out on every device',
    removeSubmit: 'Remove',
    confirmPassword: 'Confirm',
    removeDone: 'Removed the role Manager of Trưởng bộ phận QC at Mindra',
    leave: 'Unsaved data will be lost. Leave anyway?',
    stay: 'Stay',
    preview: 'Save the permissions of the role Requester',
    deed: /Assign the role Chief accountant/,
  },
} as const;

/** No name a role came with is left in Vietnamese on an English screen. */
const expectNoOriginalName = (locale: 'vi' | 'en'): void => {
  if (locale === 'vi') return;
  Object.values(ROLE_ORIGINAL_NAMES).forEach((name) => {
    expect(screen.queryByText(name)).not.toBeInTheDocument();
  });
};

const findCard = (text: string): HTMLElement | undefined =>
  screen.getAllByRole('listitem').find((item) => item.textContent.includes(text));

describe.each(['vi', 'en'] as const)('the names of the roles on the screens in %s', (locale) => {
  const words = WORDS[locale];

  beforeAll(stubModalDialogs);

  afterEach(() => {
    window.history.replaceState(null, '', '/');
    vi.unstubAllGlobals();
  });

  it('lists the nine roles, says the one chosen, its description and its dialogs', async () => {
    renderApp('/system/roles', locale);

    const list = within(await screen.findByRole('navigation', { name: words.roles }));
    Object.values(ECompanyRole).forEach((role) => {
      expect(list.getByRole('button', { name: words.names[role] })).toHaveAccessibleDescription(
        words.descriptions[role],
      );
    });
    expect(await screen.findByRole('table', { name: words.names.REQUESTER })).toBeInTheDocument();
    expectNoOriginalName(locale);

    await press(words.history);
    const history = within(await screen.findByRole('dialog', { name: words.historyTitle }));
    // A renaming is told as it was stored, in both languages.
    expect(
      await history.findByRole('cell', { name: ROLE_ORIGINAL_NAMES.ACCOUNTANT }),
    ).toBeVisible();
    expect(history.getByRole('cell', { name: RENAMED })).toBeVisible();
  });

  it('edits the name and the description as they are stored', async () => {
    renderApp('/system/roles', locale);

    await press(words.edit);

    expect(await screen.findByRole('dialog', { name: words.editTitle })).toBeInTheDocument();
    expect(screen.getByLabelText(words.editName)).toHaveValue(ROLE_ORIGINAL_NAMES.REQUESTER);

    server.use(
      http.patch('*/api/backend/roles/:role', () => new HttpResponse(null, { status: 204 })),
    );
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: words.save }),
    );
    expect(await screen.findByText(words.editDone)).toBeInTheDocument();
  });

  it('keeps what an administrator wrote for a role', async () => {
    server.use(
      http.get('*/api/backend/roles', () =>
        HttpResponse.json({
          ...roleMatrixPageFixture,
          roles: roleMatrixPageFixture.roles.map((each) =>
            each.role === ECompanyRole.Accountant
              ? { ...each, name: RENAMED, description: 'Ghi sổ hằng ngày' }
              : each,
          ),
        }),
      ),
    );
    renderApp('/system/roles', locale);

    const list = within(await screen.findByRole('navigation', { name: words.roles }));
    expect(list.getByRole('button', { name: RENAMED })).toHaveAccessibleDescription(
      'Ghi sổ hằng ngày',
    );
  });

  it('says the roles of the users, and those to filter by', async () => {
    server.use(
      http.get('*/api/backend/users', () =>
        HttpResponse.json({
          ...userPageFixture,
          items: [
            {
              ...userListItemFixture,
              roles: [
                { role: ECompanyRole.Manager, roleName: ROLE_ORIGINAL_NAMES.MANAGER },
                { role: ECompanyRole.Accountant, roleName: RENAMED },
              ],
            },
          ],
        }),
      ),
    );
    renderApp('/system/users', locale);

    expect(await screen.findByRole('cell', { name: words.listRoles })).toBeInTheDocument();
    // The cards of a phone, which only the style sheet hides on a wide window.
    expect(findCard(userListItemFixture.email)).toHaveTextContent(words.listRoles);
    await openFilter(words.userFilter);
    expect(await screen.findByRole('option', { name: words.managers })).toBeInTheDocument();
  });

  it('says the roles a user holds, can be given and has had', async () => {
    renderApp('/system/users/u-qc', locale);

    await press(words.assign);
    const dialog = within(await screen.findByRole('dialog'));
    Object.values(ECompanyRole).forEach((role) => {
      expect(dialog.getByText(words.names[role])).toBeInTheDocument();
    });
    expectNoOriginalName(locale);
    await userEvent.keyboard('{Escape}');

    await press(words.remove);
    expect(await screen.findByText(words.removeQuestion)).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');

    await userEvent.click(screen.getByRole('tab', { name: words.history }));
    expect(await screen.findByText(words.removed)).toBeInTheDocument();
    expect(screen.getByText(words.assigned)).toBeInTheDocument();
  });

  it('says the roles under review, and those to filter by', async () => {
    server.use(
      http.get('*/api/backend/access-review', () =>
        HttpResponse.json({
          items: [reviewRow],
          meta: { page: 1, limit: 50, total: 1, totalPages: 1 },
        }),
      ),
      http.get('*/api/backend/access-review/filters', () =>
        HttpResponse.json({
          companies: [],
          roles: [{ role: ECompanyRole.Manager, name: ROLE_ORIGINAL_NAMES.MANAGER }],
        }),
      ),
    );
    renderApp('/system/access-review', locale);

    expect(await screen.findByRole('cell', { name: words.names.REQUESTER })).toBeInTheDocument();
    expect(findCard('Thành Be')).toHaveTextContent(words.names.REQUESTER);
    await openFilter(words.reviewFilter);
    expect(await screen.findByRole('option', { name: words.managers })).toBeInTheDocument();
  });

  it('says the roles of the signed-in user on their profile', async () => {
    server.use(
      http.get('*/api/backend/me/profile', () =>
        HttpResponse.json({
          ...myProfileFixture,
          roles: [
            {
              companyId: mindraFixture.id,
              companyName: 'Mindra',
              role: ECompanyRole.ChiefAccountant,
              roleName: ROLE_ORIGINAL_NAMES.CHIEF_ACCOUNTANT,
            },
          ],
        }),
      ),
    );
    renderApp('/profile', locale);

    expect(
      await screen.findByRole('cell', { name: words.names.CHIEF_ACCOUNTANT }),
    ).toBeInTheDocument();
  });

  it('asks for the password of a role by its name', async () => {
    server.use(
      http.get('*/api/backend/users/:id/company-roles', () =>
        HttpResponse.json([{ ...companyRolesFixture, roles: [] }]),
      ),
    );
    renderApp('/system/users/u-qc', locale);

    await press(words.assign);
    const dialog = within(await screen.findByRole('dialog'));
    await userEvent.click(dialog.getByRole('checkbox', { name: words.names.CHIEF_ACCOUNTANT }));
    await userEvent.click(dialog.getByRole('button', { name: words.save }));

    expect(await screen.findByText(words.deed)).toBeInTheDocument();
  });

  it('names both roles in the question of a dual role, then what was assigned', async () => {
    server.use(
      http.get('*/api/backend/users/:id/company-roles', () =>
        HttpResponse.json([{ ...companyRolesFixture, roles: [] }]),
      ),
      http.post(
        '*/api/backend/users/:id/company-roles/:companyId',
        () => new HttpResponse(null, { status: 204 }),
      ),
    );
    renderApp('/system/users/u-qc', locale);
    await press(words.assign);
    const dialog = within(await screen.findByRole('dialog'));
    await userEvent.click(dialog.getByRole('checkbox', { name: words.names.CHIEF_ACCOUNTANT }));
    await userEvent.click(dialog.getByRole('checkbox', { name: words.names.CASHIER }));

    expect(await screen.findByText(words.dualRole)).toBeInTheDocument();
    await press(words.assignAnyway);
    await userEvent.click(dialog.getByRole('button', { name: words.save }));
    await screen.findByText(words.deed);
    await userEvent.type(screen.getByLabelText(words.passwordField), 'password123');
    await press(words.confirmPassword);
    expect(await screen.findByText(words.assignDone)).toBeInTheDocument();
  });

  it('names the role removed', async () => {
    server.use(
      http.delete(
        '*/api/backend/users/:id/company-roles/:companyId/:role',
        () => new HttpResponse(null, { status: 204 }),
      ),
    );
    renderApp('/system/users/u-qc', locale);
    await press(words.remove);
    await userEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: words.removeSubmit }),
    );

    expect(await screen.findByText(words.removeDone)).toBeInTheDocument();
  });

  it('names the role whose cells are being saved, and asks before they are left', async () => {
    renderApp('/system/roles', locale);
    const grid = within(await screen.findByRole('table', { name: words.names.REQUESTER }));
    const [box] = grid.getAllByRole('checkbox').filter((each) => !each.hasAttribute('disabled'));
    if (!box) throw new Error('No cell to switch');
    await userEvent.click(box);

    await press(words.names.CASHIER);
    expect(await screen.findByText(words.leave)).toBeInTheDocument();
    await press(words.stay);
    await press(words.save);
    expect(await screen.findByRole('dialog', { name: words.preview })).toBeInTheDocument();
  });
});
