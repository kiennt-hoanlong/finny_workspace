import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  ECompanyRole,
  EPermissionAction,
  EUserAccountStatus,
} from '@finny/shared';
import { QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { I18nProvider } from '@/i18n';
import { makeQueryClient } from '@/lib';
import {
  hoanLongFixture,
  mindraFixture,
  server,
  sessionUserFixture,
  stubModalDialogs,
  stubViewportWidth,
  userDetailFixture,
  userListItemFixture,
  userLockResultFixture,
} from '@/test-utils';

import { routes } from '../router';

import type { IUserListFilters, IUserListItem } from '@finny/shared';

import type { TAuthUser } from '@/features/auth';

const { Fin01 } = EAuditModule;
const VIEW_USERS = composePermissionCode(Fin01, EPermissionAction.View);
const USERS = '/system/users';
const FORBIDDEN = 'Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên';
const EMPTY = 'Không có dòng nào khớp điều kiện tìm, lọc';

/** The director of Hoàn Long, working at Mindra where no role of theirs holds a FIN-01 cell. */
const directorAtMindra: TAuthUser = {
  ...sessionUserFixture,
  activeCompany: mindraFixture,
  permissions: [],
  isActiveDirector: true,
};
const directorAtHoanLong: TAuthUser = {
  ...directorAtMindra,
  activeCompany: hoanLongFixture,
  permissions: [VIEW_USERS],
};

const administrator: IUserListItem = {
  id: 'u-a1',
  name: 'Đặng Văn Bảo',
  email: 'bao@hoanlong.vn',
  departmentName: null,
  roles: [],
  lastLoginAt: null,
  temporaryPasswordUntil: null,
  status: EUserAccountStatus.Active,
};
const NARROW_FILTERS: IUserListFilters = {
  departments: [{ id: 'd-cl', name: 'Bộ phận Chiến lược' }],
  roles: [{ role: ECompanyRole.CompanyAdmin, roleName: 'Quản trị' }],
};

const pageOf = (items: IUserListItem[]) => ({
  items,
  meta: { page: 1, limit: 50, total: items.length, totalPages: 1 },
});
const refuse = () => HttpResponse.json({ code: EApiErrorCode.PermissionDenied }, { status: 403 });

/** A backend whose session and accounts a test changes as it goes, and the app over it. */
const renderApp = (route: string, session: unknown = directorAtMindra) => {
  stubViewportWidth(1440);
  // nuqs reads the search params of the window as well as the router's.
  window.history.replaceState(null, '', route);
  const state = { session, status: administrator.status, checks: [] as unknown[] };
  const isWide = (): boolean =>
    (state.session as TAuthUser).activeCompany?.id === hoanLongFixture.id;
  server.use(
    http.get('*/api/backend/auth/me', () => HttpResponse.json(state.session as TAuthUser)),
    http.get('*/api/backend/auth/companies', () =>
      HttpResponse.json([hoanLongFixture, mindraFixture]),
    ),
    http.post('*/api/backend/access/screen-checks', async ({ request }) => {
      state.checks.push(await request.json());
      return refuse();
    }),
    http.get('*/api/backend/users', ({ request }) => {
      const rows = [
        { ...administrator, status: state.status },
        ...(isWide() ? [userListItemFixture] : []),
      ];
      const q = new URL(request.url).searchParams.get('q') ?? '';
      return HttpResponse.json(pageOf(rows.filter(({ name }) => name.includes(q))));
    }),
    http.get('*/api/backend/users/filters', () => HttpResponse.json(NARROW_FILTERS)),
    http.get('*/api/backend/users/:id', () =>
      HttpResponse.json({
        ...userDetailFixture,
        id: administrator.id,
        name: administrator.name,
        status: state.status,
        actions: {
          canEdit: false,
          canChangeEmail: false,
          canReissuePassword: false,
          canLock: false,
          canUnlock: false,
          isUnlockByDocumentOnly: false,
          canRemoveTempLock: false,
          canEmergencyLock: state.status === EUserAccountStatus.Active,
          canEndSessions: false,
          canRemoveLarkLink: false,
        },
      }),
    ),
    http.post('*/api/backend/users/:id/emergency-lock', () => {
      state.status = EUserAccountStatus.Locked;
      return HttpResponse.json(userLockResultFixture);
    }),
  );
  const router = createMemoryRouter(routes, { initialEntries: [route] });
  // The client of the app: what it read stays fresh for a while, as for a user.
  const queryClient = makeQueryClient();
  queryClient.setDefaultOptions({
    ...queryClient.getDefaultOptions(),
    queries: { ...queryClient.getDefaultOptions().queries, retry: false },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <I18nProvider locale="vi">
        <RouterProvider router={router} />
      </I18nProvider>
    </QueryClientProvider>,
  );
  return { router, queryClient, state };
};

const findMenu = (): Promise<HTMLElement> =>
  screen.findByRole('navigation', { name: 'Menu chính' });
const findUsersTitle = (): Promise<HTMLElement> =>
  screen.findByRole('heading', { level: 1, name: 'Người dùng' });
const findAccountTitle = (): Promise<HTMLElement> =>
  screen.findByRole('heading', { level: 1, name: administrator.name });
/** Of the list: the page of an account has a table as well. */
const findNames = async (): Promise<(string | null)[]> => {
  await findUsersTitle();
  const table = await screen.findByRole('table');
  return within(table)
    .getAllByRole('link')
    .map((link) => link.textContent);
};
const findAdministratorRow = async (): Promise<HTMLElement> => {
  await findUsersTitle();
  const table = await screen.findByRole('table');
  return within(table).getByRole('row', { name: new RegExp(administrator.name) });
};

describe('the list of users for a director without the View cell (FIN-01 QT-10a f)', () => {
  beforeAll(stubModalDialogs);
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('is reached from the menu and the only tile of the overview (H41)', async () => {
    const { router, state } = renderApp('/');

    await userEvent.click(await within(await findMenu()).findByRole('link', { name: 'Hệ thống' }));
    await screen.findByRole('heading', { level: 1, name: 'Hệ thống' });
    expect(screen.getAllByRole('link', { name: /^Mở / }).map((link) => link.ariaLabel)).toEqual([
      'Mở Người dùng',
    ]);
    await userEvent.click(screen.getByRole('link', { name: 'Mở Người dùng' }));

    expect(await findNames()).toEqual([administrator.name]);
    expect(router.state.location.pathname).toBe(USERS);
    expect(state.checks).toEqual([]);
  });

  it('opens by its address, with its own tab alone, no company named and nothing to add (H41)', async () => {
    const { queryClient, state } = renderApp(USERS);

    expect(await findNames()).toEqual([administrator.name]);
    const tabs = within(screen.getByRole('navigation', { name: 'Quản trị' }));
    expect(tabs.getAllByRole('link').map((link) => link.textContent)).toEqual(['Người dùng']);
    expect(screen.queryByText('Tại Mindra')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Thêm người dùng' })).not.toBeInTheDocument();
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(state.checks).toEqual([]);
  });

  it('says that nobody matches a search for someone who is no administrator (H43)', async () => {
    renderApp(USERS);
    await findNames();

    await userEvent.type(screen.getByRole('searchbox'), 'QC');

    expect(await screen.findByText(EMPTY)).toBeInTheDocument();
    expect(screen.getByText('Tổng số: 0')).toBeInTheDocument();
  });

  it.each([
    ['Lọc theo phòng ban', ['Phòng ban: Tất cả', 'Phòng ban: Bộ phận Chiến lược']],
    ['Lọc theo vai trò', ['Vai trò: Tất cả', 'Vai trò: Quản trị']],
  ])('offers what the server names under "%s", and nothing else (H44)', async (label, options) => {
    renderApp(USERS);
    await findNames();

    const select = screen.getByRole('combobox', { name: label });
    await userEvent.click(select);

    await screen.findByRole('option', { name: options[1] });
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(options);
  });

  it('leads on to the requests to the CEO by the tab, now that the overview holds a tile', async () => {
    server.use(
      http.get('*/api/backend/approvals/access', () => HttpResponse.json({ isVisible: true })),
    );
    const { router } = renderApp('/');

    await userEvent.click(await within(await findMenu()).findByRole('link', { name: 'Hệ thống' }));
    await userEvent.click(await screen.findByRole('link', { name: 'Mở Người dùng' }));
    await findUsersTitle();
    const tabs = within(await screen.findByRole('navigation', { name: 'Quản trị' }));
    await userEvent.click(await tabs.findByRole('link', { name: 'Xác nhận của Tổng giám đốc' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Xác nhận của Tổng giám đốc' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/system/ceo-approvals');
  });

  it('opens an administrator without asking for what needs the View cell (H46)', async () => {
    const calls: string[] = [];
    const recordCall = ({ request }: { request: Request }): void => {
      const [, path] = new URL(request.url).pathname.split('/api/backend');
      if (path) calls.push(`${request.method} ${path}`);
    };
    server.events.on('request:start', recordCall);
    try {
      const { queryClient, state } = renderApp(`${USERS}/${administrator.id}`);
      await findAccountTitle();
      await waitFor(() => expect(queryClient.isFetching()).toBe(0));

      expect(screen.getByRole('region', { name: 'Thông tin' })).toBeInTheDocument();
      expect(
        screen.queryByRole('region', { name: 'Vai trò theo pháp nhân' }),
      ).not.toBeInTheDocument();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      const actions = within(screen.getByRole('group', { name: 'Thao tác trên tài khoản' }));
      expect(actions.getAllByRole('button').map((button) => button.textContent)).toEqual([
        'Khóa khẩn',
      ]);
      // The account itself; the rest is what the frame reads for everyone who works. The e2e suite
      // of the backend asks for the same ones as such a director (H46).
      expect([...new Set(calls)].sort()).toEqual([
        'GET /approvals/access',
        'GET /auth/access',
        'GET /auth/companies',
        'GET /auth/me',
        'GET /auth/session',
        'GET /me/approver-status',
        'GET /partner-code-changes/waiting-for-me',
        'GET /payroll-requests/pending-for-me',
        `GET /users/${administrator.id}`,
      ]);
      expect(state.checks).toEqual([]);
    } finally {
      server.events.removeListener('request:start', recordCall);
    }
  });

  describe('after an emergency lock', () => {
    const lockFromList = async () => {
      const app = renderApp(USERS);
      const row = await findAdministratorRow();
      expect(within(row).getByText('Đang hoạt động')).toBeInTheDocument();
      await userEvent.click(within(row).getByRole('link', { name: administrator.name }));
      await findAccountTitle();
      expect(screen.queryByRole('tab')).not.toBeInTheDocument();
      const actions = within(screen.getByRole('group', { name: 'Thao tác trên tài khoản' }));
      expect(actions.getAllByRole('button').map((button) => button.textContent)).toEqual([
        'Khóa khẩn',
      ]);
      await userEvent.click(actions.getByRole('button', { name: 'Khóa khẩn' }));
      const dialog = within(screen.getByRole('dialog'));
      await userEvent.type(dialog.getByLabelText('Mật khẩu hiện tại'), 'password123');
      await userEvent.click(dialog.getByRole('button', { name: 'Xác nhận' }));
      await screen.findByText(`Đã khóa khẩn tài khoản ${administrator.name}`);
      return app;
    };

    it('shows the account locked when the breadcrumb leads back (H42)', async () => {
      const { state } = await lockFromList();
      const breadcrumb = within(screen.getByRole('navigation', { name: 'Đường dẫn' }));

      await userEvent.click(breadcrumb.getByRole('link', { name: 'Người dùng' }));

      const row = await findAdministratorRow();
      expect(await within(row).findByText('Đã khóa')).toBeInTheDocument();
      expect(state.checks).toEqual([]);
    });

    it('shows the account locked on Back (E44, lesson L-004)', async () => {
      const { router } = await lockFromList();

      await act(async () => router.navigate(-1));

      const row = await findAdministratorRow();
      expect(await within(row).findByText('Đã khóa')).toBeInTheDocument();
      expect(within(row).queryByText('Đang hoạt động')).not.toBeInTheDocument();
    });
  });

  it('follows the working company there and back, keeping no row of the other (H45, E45)', async () => {
    const { router, state } = renderApp(USERS);
    server.use(
      http.post('*/api/backend/auth/active-company', async ({ request }) => {
        const { companyId } = (await request.json()) as { companyId: string };
        state.session = companyId === hoanLongFixture.id ? directorAtHoanLong : directorAtMindra;
        return HttpResponse.json(state.session as TAuthUser);
      }),
    );
    const switchTo = async (from: RegExp, to: RegExp): Promise<void> => {
      await userEvent.click(await screen.findByRole('button', { name: from }));
      await userEvent.click(await screen.findByRole('menuitemradio', { name: to }));
      await waitFor(() => expect(router.state.location.pathname).toBe('/'));
      await screen.findByRole('button', { name: to });
    };
    const openUsers = async (): Promise<number> => {
      await act(async () => router.navigate('/system'));
      await screen.findByRole('heading', { level: 1, name: 'Hệ thống' });
      const tileCount = screen.getAllByRole('link', { name: /^Mở / }).length;
      await userEvent.click(screen.getByRole('link', { name: 'Mở Người dùng' }));
      return tileCount;
    };
    expect(await findNames()).toEqual([administrator.name]);

    await switchTo(/MDR · Mindra/, /HL · Hoàn Long/);
    expect(await openUsers()).toBe(5);
    expect(await findNames()).toEqual([administrator.name, userListItemFixture.name]);
    expect(screen.getByText('Tại Hoàn Long')).toBeInTheDocument();

    await switchTo(/HL · Hoàn Long/, /MDR · Mindra/);
    expect(await openUsers()).toBe(1);
    expect(await findNames()).toEqual([administrator.name]);
    expect(screen.queryByText('Tại Hoàn Long')).not.toBeInTheDocument();
    expect(state.checks).toEqual([]);
  });

  describe('for whom it stays closed', () => {
    const usersCheck = { module: Fin01, action: EPermissionAction.View, path: USERS };

    it.each([
      ['no director (R34)', { ...directorAtMindra, isActiveDirector: false }],
      [
        'a director whose server does not say so yet (E46)',
        { ...directorAtMindra, isActiveDirector: undefined },
      ],
    ])('leads home with one report: %s', async (_who, session) => {
      const { router, queryClient, state } = renderApp(USERS, session);

      expect(await screen.findByText(FORBIDDEN)).toBeInTheDocument();
      expect(router.state.location.pathname).toBe('/');
      await waitFor(() => expect(queryClient.isFetching()).toBe(0));
      expect(state.checks).toEqual([usersCheck]);
      expect(
        within(await findMenu()).queryByRole('link', { name: 'Hệ thống' }),
      ).not.toBeInTheDocument();
    });

    it('leads home, reporting nothing more, once a read is refused: the role is gone (R35)', async () => {
      const { router, queryClient, state } = renderApp(USERS);
      await findNames();
      state.session = { ...directorAtMindra, isActiveDirector: false };
      server.use(
        http.get('*/api/backend/users', refuse),
        http.get('*/api/backend/users/filters', refuse),
      );

      await userEvent.type(screen.getByRole('searchbox'), 'x');

      expect(await screen.findByText(FORBIDDEN)).toBeInTheDocument();
      expect(router.state.location.pathname).toBe('/');
      expect(screen.queryByText(administrator.name)).not.toBeInTheDocument();
      await waitFor(() => expect(queryClient.isFetching()).toBe(0));
      expect(state.checks).toEqual([]);
      expect(
        within(await findMenu()).queryByRole('link', { name: 'Hệ thống' }),
      ).not.toBeInTheDocument();
    });

    it('leads home as well once reading again what is on screen is refused (R35)', async () => {
      const { router, queryClient, state } = renderApp(USERS);
      await findNames();
      state.session = { ...directorAtMindra, isActiveDirector: false };
      server.use(
        http.get('*/api/backend/users', refuse),
        http.get('*/api/backend/users/filters', refuse),
      );

      await act(async () =>
        queryClient.invalidateQueries({ predicate: ({ queryKey }) => queryKey[0] !== 'auth' }),
      );

      expect(await screen.findByText(FORBIDDEN)).toBeInTheDocument();
      expect(router.state.location.pathname).toBe('/');
      expect(screen.queryByText(administrator.name)).not.toBeInTheDocument();
      await waitFor(() => expect(queryClient.isFetching()).toBe(0));
      expect(state.checks).toEqual([]);
    });
  });

  it.each(['/system/companies', '/system/roles', '/system/access-review', '/system/sessions'])(
    'opens no other screen of FIN-01: %s (R38)',
    async (path) => {
      const { router, state } = renderApp(path);

      expect(await screen.findByText(FORBIDDEN)).toBeInTheDocument();
      expect(router.state.location.pathname).toBe('/');
      await waitFor(() =>
        expect(state.checks).toEqual([{ module: Fin01, action: EPermissionAction.View, path }]),
      );
    },
  );

  it.each([
    [
      'the server fails',
      'Thử lại',
      () => HttpResponse.json({ code: 'INTERNAL_ERROR' }, { status: 500 }),
    ],
    ['the connection is lost', 'Tải lại', () => HttpResponse.error()],
  ])('keeps the page and offers to read again when %s (R40)', async (_what, name, fail) => {
    const { router, state } = renderApp(USERS);
    server.use(http.get('*/api/backend/users', fail, { once: true }));

    await findUsersTitle();
    const retry = await screen.findByRole('button', { name });
    expect(screen.queryByText(EMPTY)).not.toBeInTheDocument();
    expect(screen.queryByText(FORBIDDEN)).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe(USERS);
    await userEvent.click(retry);

    expect(await findNames()).toEqual([administrator.name]);
    expect(state.checks).toEqual([]);
  });
});
