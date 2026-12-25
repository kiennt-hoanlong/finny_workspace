import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  ELoginNotice,
  EPermissionAction,
  WORKING_COMPANY_HEADER,
} from '@finny/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { I18nProvider } from '@/i18n';
import {
  hoanLongFixture,
  mindraFixture,
  server,
  sessionUserFixture,
  stubViewportWidth,
} from '@/test-utils';

import { routes } from './router';

import type { ILoginNotice } from '@finny/shared';

const SESSION_ENDED = 'Phiên đăng nhập đã kết thúc. Hãy đăng nhập lại';
const ACCOUNT = `Tài khoản ${sessionUserFixture.name}`;
const VIEW_PARTNERS = composePermissionCode(EAuditModule.Fin03, EPermissionAction.View);
const VIEW_LEDGER = composePermissionCode(EAuditModule.Fin13, EPermissionAction.View);
const CREATE_PARTNERS = composePermissionCode(EAuditModule.Fin03, EPermissionAction.Create);
const unauthenticated = () => HttpResponse.json({}, { status: 401 });

const renderApp = (route: string) => {
  // Desktop: the side menu is on the page, not in the drawer.
  stubViewportWidth(1440);
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const router = createMemoryRouter(routes, { initialEntries: [route] });
  render(
    <QueryClientProvider client={queryClient}>
      <I18nProvider locale="vi">
        <RouterProvider router={router} />
      </I18nProvider>
    </QueryClientProvider>,
  );
  return { router, queryClient };
};

const beGuest = (): void => {
  server.use(
    http.get('*/api/backend/auth/me', unauthenticated),
    http.post('*/api/auth/refresh', unauthenticated),
  );
};

const beSignedIn = (user = sessionUserFixture): void => {
  server.use(http.get('*/api/backend/auth/me', () => HttpResponse.json(user)));
};

const acceptLoginOf = (user: typeof sessionUserFixture, notice: ILoginNotice | null): void => {
  server.use(
    http.post('*/api/auth/login', () => {
      beSignedIn(user);
      return HttpResponse.json({ user, notice });
    }),
  );
};

const logIn = async (): Promise<void> => {
  await userEvent.type(await screen.findByLabelText('Email'), 'demo@example.com');
  await userEvent.type(screen.getByLabelText('Mật khẩu'), 'password123');
  await userEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }));
};

/** Opens the account menu of the header and returns it. */
const openAccountMenu = async (): Promise<HTMLElement> => {
  await userEvent.click(await screen.findByRole('button', { name: ACCOUNT }));
  return screen.getByRole('menu', { name: ACCOUNT });
};

const sideMenuLabels = (): (string | null)[] =>
  within(screen.getByRole('navigation', { name: 'Menu chính' }))
    .getAllByRole('link')
    .map((link) => link.textContent);

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('the frames', () => {
  it('sends a guest to the login page, which has no side menu', async () => {
    beGuest();
    const { router } = renderApp('/catalogs/partners');

    expect(await screen.findByRole('heading', { name: 'Đăng nhập' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
    expect(router.state.location.search).toBe('?next=%2Fcatalogs%2Fpartners');
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
    expect(screen.queryByRole('banner')).not.toBeInTheDocument();
  });

  it('lets a guest switch the language on the login page', async () => {
    beGuest();
    renderApp('/login');

    await userEvent.click(await screen.findByRole('button', { name: 'en' }));
    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument();
  });

  it('takes a signed-in user from the login page to the overview', async () => {
    beSignedIn();
    const { router } = renderApp('/login');

    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(await screen.findByRole('link', { current: 'page' })).toHaveAccessibleName('Tổng quan');
  });

  it('shows an unknown page inside the frame, under its module', async () => {
    beSignedIn({ ...sessionUserFixture, permissions: [VIEW_PARTNERS] });
    renderApp('/catalogs/no-such-page');

    expect(
      await screen.findByRole('heading', { name: 'Không tìm thấy trang' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { current: 'page' })).toHaveAccessibleName('Danh mục');
  });

  it('opens the partner list inside the frame, under the catalogs', async () => {
    beSignedIn({ ...sessionUserFixture, permissions: [VIEW_PARTNERS, CREATE_PARTNERS] });
    renderApp('/catalogs/partners');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Danh bạ đối tác' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Menu chính' })).toBeInTheDocument();
    expect(screen.getByRole('link', { current: 'page' })).toHaveAccessibleName('Danh mục');
    // UC 4.1, step 7: the suggestions waiting, first of the buttons.
    expect(await screen.findByRole('link', { name: 'Đề xuất gộp (3)' })).toHaveAttribute(
      'href',
      '/catalogs/partners/merge-suggestions',
    );
    const buttons = screen.getAllByRole('link', {
      name: /^(Đề xuất gộp|Nhập từ Excel|Thêm đối tác)/,
    });
    expect(buttons.map((button) => button.textContent)).toEqual([
      'Đề xuất gộp (3)',
      // With the rows awaiting a choice, once they are read.
      expect.stringMatching(/^Nhập từ Excel/),
      'Thêm đối tác',
    ]);
  });

  it('shows no merge suggestions to a user who may not view the partners', async () => {
    let suggestionReads = 0;
    server.use(
      http.get('*/partner-merge-suggestions', () => {
        suggestionReads += 1;
      }),
    );
    beSignedIn();
    renderApp('/catalogs/partners');

    // The partner pages ask for View (QT-19 a): the list itself is refused, count and all.
    expect(
      await screen.findByRole('heading', {
        name: 'Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên',
      }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Đề xuất gộp/ })).not.toBeInTheDocument();
    expect(suggestionReads).toBe(0);
  });

  it('opens the merge suggestions inside the frame, under the catalogs', async () => {
    beSignedIn({ ...sessionUserFixture, permissions: [VIEW_PARTNERS] });
    renderApp('/catalogs/partners/merge-suggestions');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Đề xuất gộp' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { current: 'page' })).toHaveAccessibleName('Danh mục');
  });

  it('opens a merge suggestion inside the frame, under the catalogs', async () => {
    beSignedIn({ ...sessionUserFixture, permissions: [VIEW_PARTNERS] });
    renderApp('/catalogs/partners/merge-suggestions/pms-1');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Đề xuất gộp' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('region', { name: 'DT00125 Công ty TNHH Vật tư Minh An' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { current: 'page' })).toHaveAccessibleName('Danh mục');
  });

  it('opens a partner inside the frame, with its links under the catalogs', async () => {
    beSignedIn({ ...sessionUserFixture, permissions: [VIEW_PARTNERS] });
    renderApp('/catalogs/partners/pt-1');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'NCC0001 An Phat Paper Co., Ltd' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { current: 'page' })).toHaveAccessibleName('Danh mục');
    const breadcrumb = screen.getByRole('navigation', { name: 'Đường dẫn' });
    expect(within(breadcrumb).getByRole('link', { name: 'Danh bạ đối tác' })).toHaveAttribute(
      'href',
      '/catalogs/partners',
    );
    expect(screen.getByRole('link', { name: 'Sửa' })).toHaveAttribute(
      'href',
      '/catalogs/partners/pt-1/edit',
    );
  });

  it('opens a code-change request to a user without any cell of FIN-03 (Q21)', async () => {
    // The CEO who approves it may not see the partner directory.
    beSignedIn({ ...sessionUserFixture, permissions: [] });
    renderApp('/catalogs/partners/code-changes/pcc-2');

    expect(
      await screen.findByRole('region', { name: 'Duyệt bước kế toán trưởng' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Yêu cầu đổi mã' })).toBeInTheDocument();
  });

  it('keeps the side menu and the header when a page fails', async () => {
    // React Router reports what the boundary caught.
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    beSignedIn({ ...sessionUserFixture, permissions: [VIEW_PARTNERS] });
    server.use(http.get('*/partners/:id', () => HttpResponse.json({}, { status: 500 })));
    renderApp('/catalogs/partners/pt-1');

    expect(await screen.findByRole('alert')).toHaveTextContent('Đã có lỗi xảy ra');
    expect(screen.getByRole('navigation', { name: 'Menu chính' })).toBeInTheDocument();
    expect(screen.getByRole('banner')).toHaveTextContent('Finny');
  });
});

describe('login and what follows it', () => {
  it('shows the login notice once, on the page the login opens', async () => {
    beGuest();
    // With View on FIN-03, so that the partner list opens after the notice.
    acceptLoginOf(
      { ...sessionUserFixture, permissions: [VIEW_PARTNERS] },
      { code: ELoginNotice.NoRoleAtDefaultCompany, defaultCompanyName: 'Mindra' },
    );
    const { router } = renderApp('/login');
    await logIn();

    const notice = 'Bạn không còn vai trò ở Mindra nên đang làm việc ở Hoàn Long';
    expect(await screen.findByText(notice)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');

    await router.navigate('/catalogs/partners');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Danh bạ đối tác' }),
    ).toBeInTheDocument();
    expect(screen.queryByText(notice)).not.toBeInTheDocument();
  });

  it('opens the page without a notice when the login has none', async () => {
    beGuest();
    // With a permission outside the catalogs, so that the home page has no notice of its own (6b).
    acceptLoginOf({ ...sessionUserFixture, permissions: [VIEW_LEDGER] }, null);
    const { router } = renderApp('/login');
    await logIn();

    expect(await screen.findByRole('heading', { name: 'Finny' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('takes a user with a temporary password to the change-password page, whatever ?next says', async () => {
    beGuest();
    acceptLoginOf({ ...sessionUserFixture, mustChangePassword: true }, null);
    const { router } = renderApp('/login?next=%2Fcatalogs%2Fpartners');
    await logIn();

    expect(await screen.findByRole('heading', { name: 'Đổi mật khẩu' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/change-password');
    // The way out for a user who will not change it now: the logout of the account menu.
    const menu = await openAccountMenu();
    expect(within(menu).getByRole('menuitem', { name: 'Đăng xuất' })).toBeEnabled();
  });

  it('returns to the login page, without a session message, on logout', async () => {
    beSignedIn();
    server.use(
      http.post('*/api/auth/logout', () => {
        beGuest();
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { router } = renderApp('/');
    const menu = await openAccountMenu();
    await userEvent.click(within(menu).getByRole('menuitem', { name: 'Đăng xuất' }));

    expect(await screen.findByLabelText('Mật khẩu')).toBeInTheDocument();
    expect(router.state.location).toMatchObject({ pathname: '/login', search: '' });
    expect(screen.queryByText(SESSION_ENDED)).not.toBeInTheDocument();
  });
});

describe('a session that ended (6a)', () => {
  it('sends a signed-in user whose request is answered 401 to the login page with the message', async () => {
    beSignedIn({ ...sessionUserFixture, permissions: [VIEW_PARTNERS] });
    const { router } = renderApp('/catalogs/partners?q=pen');
    expect(await screen.findByRole('button', { name: ACCOUNT })).toBeInTheDocument();

    beGuest();
    server.use(http.get('*/api/backend/partners', unauthenticated));
    await userEvent.type(await screen.findByRole('searchbox'), 'x');

    expect(await screen.findByText(SESSION_ENDED)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
    const query = new URLSearchParams(router.state.location.search);
    expect(query.get('reason')).toBe('session-ended');
    expect(query.get('next')).toMatch(/^\/catalogs\/partners\?q=pen/);
    expect(screen.getByLabelText('Mật khẩu')).toBeInTheDocument();
  });

  it('keeps the email of the ended session in the field, never in the address (6a, v2.39)', async () => {
    beSignedIn({ ...sessionUserFixture, permissions: [VIEW_PARTNERS] });
    const { router } = renderApp('/catalogs/partners');
    expect(await screen.findByRole('button', { name: ACCOUNT })).toBeInTheDocument();

    beGuest();
    server.use(http.get('*/api/backend/partners', unauthenticated));
    await userEvent.type(await screen.findByRole('searchbox'), 'x');

    expect(await screen.findByText(SESSION_ENDED)).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveValue(sessionUserFixture.email);
    expect(screen.getByLabelText('Mật khẩu')).toHaveValue('');
    expect(router.state.location.search).not.toContain(
      encodeURIComponent(sessionUserFixture.email),
    );
  });

  it('sends a user whose session ended on a protected page to the login page with the message', async () => {
    beSignedIn();
    const { router, queryClient } = renderApp('/change-password');
    expect(await screen.findByRole('heading', { name: 'Đổi mật khẩu' })).toBeInTheDocument();

    beGuest();
    await queryClient.invalidateQueries();

    expect(await screen.findByText(SESSION_ENDED)).toBeInTheDocument();
    expect(router.state.location).toMatchObject({
      pathname: '/login',
      search: '?reason=session-ended&next=%2Fchange-password',
    });
  });

  it('shows the login page without the message to a visitor who was never signed in', async () => {
    beGuest();
    const { router } = renderApp('/catalogs/partners/new');

    expect(await screen.findByLabelText('Mật khẩu')).toBeInTheDocument();
    expect(router.state.location.search).toBe('?next=%2Fcatalogs%2Fpartners%2Fnew');
    expect(screen.queryByText(SESSION_ENDED)).not.toBeInTheDocument();
  });

  it('sends a visitor who opens the overview to the login page, without the message', async () => {
    beGuest();
    const { router } = renderApp('/');

    expect(await screen.findByLabelText('Mật khẩu')).toBeInTheDocument();
    expect(router.state.location).toMatchObject({ pathname: '/login', search: '?next=%2F' });
    expect(screen.queryByText(SESSION_ENDED)).not.toBeInTheDocument();
  });
});

describe('the profile page (FIN-01 UC 4.2)', () => {
  it('opens from the account menu for a user without any permission, and leads to the change of password (H09)', async () => {
    beSignedIn({ ...sessionUserFixture, permissions: [] });
    const { router } = renderApp('/');
    const menu = await openAccountMenu();
    await userEvent.click(within(menu).getByRole('menuitem', { name: 'Hồ sơ của tôi' }));

    expect(await screen.findByRole('heading', { name: 'Hồ sơ của tôi' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/profile');
    expect(await screen.findByLabelText('Email')).toHaveValue('qc@mindra.vn');

    await userEvent.click(screen.getByRole('link', { name: 'Đổi mật khẩu' }));
    expect(await screen.findByLabelText('Mật khẩu hiện tại')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/change-password');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('link', { name: 'Quay lại Hồ sơ của tôi' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/profile'));
  });

  it('sends a guest to the login page', async () => {
    beGuest();
    const { router } = renderApp('/profile');
    expect(await screen.findByLabelText('Mật khẩu')).toBeInTheDocument();
    expect(router.state.location.search).toBe('?next=%2Fprofile');
  });
});

describe('a temporary password (FIN-01 UC 4.2, 1a)', () => {
  const TEMPORARY = 'Bạn đang dùng mật khẩu tạm. Hãy đổi mật khẩu trước khi tiếp tục';
  const temporaryUser = { ...sessionUserFixture, mustChangePassword: true };

  it.each([
    '/',
    '/profile',
    '/catalogs/partners',
    '/catalogs/partners/new',
    '/catalogs/no-such-page',
  ])('sends a user who opens %s to the change-password page with the notice', async (route) => {
    beSignedIn(temporaryUser);
    const { router } = renderApp(route);

    expect(await screen.findByText(TEMPORARY)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/change-password');
    expect(screen.getByLabelText('Mật khẩu hiện tại')).toBeInTheDocument();
  });

  it('sends a user there when the backend refuses a request for that reason', async () => {
    beSignedIn();
    // The first request the directory sends is its screen check (FIN-01 NFR 11).
    server.use(
      http.post('*/api/backend/access/screen-checks', () =>
        HttpResponse.json({ code: EApiErrorCode.PasswordChangeRequired }, { status: 403 }),
      ),
    );
    const { router } = renderApp('/catalogs/partners');

    expect(await screen.findByText(TEMPORARY)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/change-password');
  });

  it('returns to the login page with the message once the password is changed', async () => {
    beSignedIn(temporaryUser);
    server.use(
      http.post('*/api/auth/change-password', () => {
        beGuest();
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { router } = renderApp('/change-password');
    await userEvent.type(await screen.findByLabelText('Mật khẩu hiện tại'), 'temp-password1');
    await userEvent.type(screen.getByLabelText('Mật khẩu mới'), 'new-password1');
    await userEvent.type(screen.getByLabelText('Nhập lại mật khẩu mới'), 'new-password1');
    await userEvent.click(screen.getByRole('button', { name: 'Đổi mật khẩu' }));

    expect(
      await screen.findByText('Đã đổi mật khẩu. Hãy đăng nhập lại bằng mật khẩu mới'),
    ).toBeInTheDocument();
    expect(router.state.location).toMatchObject({
      pathname: '/login',
      search: '?reason=password-changed',
    });
    expect(screen.getByLabelText('Mật khẩu')).toBeInTheDocument();
  });
});

describe('the working company in the app frame', () => {
  it('shows the company in the header and the 6b message to a user whose roles open no screen', async () => {
    beSignedIn({ ...sessionUserFixture, permissions: [] });
    renderApp('/');
    expect(await screen.findByText('HL · Hoàn Long')).toBeInTheDocument();
    expect(screen.getByRole('banner')).toHaveTextContent('HL · Hoàn Long');
    expect(
      screen.getByText(/^Vai trò của bạn tại Hoàn Long chưa có màn hình nào ở bản hiện tại\./),
    ).toBeInTheDocument();
    const labels = sideMenuLabels();
    expect(labels).toContain('Tổng quan');
    expect(labels).not.toContain('Danh mục');
    expect(labels).not.toContain('Hệ thống');
  });

  it('lists in the side menu the modules the permissions at the working company open', async () => {
    beSignedIn({ ...sessionUserFixture, permissions: [VIEW_PARTNERS] });
    renderApp('/');
    expect(await screen.findByRole('link', { name: 'Danh mục' })).toHaveAttribute(
      'href',
      '/catalogs',
    );
    expect(sideMenuLabels()).not.toContain('Hệ thống');
    expect(screen.queryByText(/chưa có màn hình nào/)).not.toBeInTheDocument();
  });

  it('sends the company of this tab with a write, and the new one after a switch (H04)', async () => {
    const companies: (string | null)[] = [];
    // Partners may be edited at both companies; the system screens open at Hoàn Long only.
    const editPartners = [
      VIEW_PARTNERS,
      composePermissionCode(EAuditModule.Fin03, EPermissionAction.Update),
    ];
    const viewSystem = composePermissionCode(EAuditModule.Fin01, EPermissionAction.View);
    const user = { ...sessionUserFixture, permissions: [...editPartners, viewSystem] };
    beSignedIn(user);
    server.use(
      http.get('*/api/backend/auth/companies', () =>
        HttpResponse.json([hoanLongFixture, mindraFixture]),
      ),
      http.post('*/api/backend/auth/active-company', () =>
        HttpResponse.json({ ...user, permissions: editPartners, activeCompany: mindraFixture }),
      ),
      http.patch('*/api/backend/partners/:id', ({ request }) => {
        companies.push(request.headers.get(WORKING_COMPANY_HEADER));
        return HttpResponse.json({}, { status: 500 });
      }),
    );
    const { router } = renderApp('/catalogs/partners/pt-1/edit');
    const save = async (sent: number): Promise<void> => {
      await userEvent.click(await screen.findByRole('button', { name: 'Lưu' }));
      await waitFor(() => expect(companies).toHaveLength(sent));
    };
    await save(1);
    expect(sideMenuLabels()).toContain('Hệ thống');

    await userEvent.click(screen.getByRole('button', { name: /HL · Hoàn Long/ }));
    await userEvent.click(screen.getByRole('menuitemradio', { name: /MDR · Mindra/ }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(await screen.findByRole('button', { name: /MDR · Mindra/ })).toBeInTheDocument();
    // The roles at Mindra open no system screen: the side menu follows the switch.
    expect(sideMenuLabels()).not.toContain('Hệ thống');

    await router.navigate('/catalogs/partners/pt-1/edit');
    await save(2);
    expect(companies).toEqual([hoanLongFixture.id, mindraFixture.id]);
  });

  it('reads nothing of the page left at the new company after a switch (FIN-01 NFR 11)', async () => {
    const readsAfterSwitch: string[] = [];
    let isSwitched = false;
    const user = { ...sessionUserFixture, permissions: [VIEW_PARTNERS] };
    beSignedIn(user);
    server.use(
      http.get('*/api/backend/auth/companies', () =>
        HttpResponse.json([hoanLongFixture, mindraFixture]),
      ),
      http.post('*/api/backend/auth/active-company', () => {
        isSwitched = true;
        return HttpResponse.json({ ...user, permissions: [], activeCompany: mindraFixture });
      }),
    );
    const recordRead = ({ request }: { request: Request }): void => {
      const { pathname } = new URL(request.url);
      // The account button of the frame counts what waits for the user at every company, on any page
      // and without a cell (FIN-01 UC 4.2): not a read of the page left, and never refused.
      const isFrameRead = pathname.endsWith('/partner-code-changes/waiting-for-me');
      if (isSwitched && request.method === 'GET' && pathname.includes('/partner') && !isFrameRead) {
        readsAfterSwitch.push(pathname);
      }
    };
    server.events.on('request:start', recordRead);
    try {
      const { router, queryClient } = renderApp('/catalogs/partners');
      expect((await screen.findAllByText('An Phat Paper Co., Ltd')).length).toBeGreaterThan(0);
      await waitFor(() => expect(queryClient.isFetching()).toBe(0));

      await userEvent.click(screen.getByRole('button', { name: /HL · Hoàn Long/ }));
      await userEvent.click(screen.getByRole('menuitemradio', { name: /MDR · Mindra/ }));
      await waitFor(() => expect(router.state.location.pathname).toBe('/'));
      await waitFor(() => {
        expect(queryClient.isMutating()).toBe(0);
        expect(queryClient.isFetching()).toBe(0);
      });

      // Mindra opens no catalog for this user: a read sent there would be refused and logged.
      expect(readsAfterSwitch).toEqual([]);
    } finally {
      server.events.removeListener('request:start', recordRead);
    }
  });
});
