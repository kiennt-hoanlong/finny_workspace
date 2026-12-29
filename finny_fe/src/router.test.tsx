import { StrictMode } from 'react';

import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  ELoginNotice,
  EPermissionAction,
  WORKING_COMPANY_HEADER,
} from '@finny/shared';
import {
  focusManager,
  onlineManager,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { APP_PATHS } from '@/constants';
import { findScreenModule } from '@/features/access';
import { I18nProvider } from '@/i18n';
import {
  hoanLongFixture,
  mindraFixture,
  partnerCodeChangeAtChiefAccountantFixture,
  pendingApprovalFixture,
  roleMatrixPageFixture,
  server,
  sessionUserFixture,
  stubModalDialogs,
  stubViewportWidth,
  userListItemFixture,
} from '@/test-utils';
import { ToastProvider } from '@mindra-ui';

import { routes } from './router';

import type { ILoginNotice, IScreenCheckInput } from '@finny/shared';
import type { RouteObject } from 'react-router';

import type { TLocale } from '@/i18n';

const SESSION_ENDED = 'Phiên đăng nhập đã kết thúc. Hãy đăng nhập lại';
const ACCOUNT = `Tài khoản ${sessionUserFixture.name}`;
const VIEW_PARTNERS = composePermissionCode(EAuditModule.Fin03, EPermissionAction.View);
const VIEW_LEDGER = composePermissionCode(EAuditModule.Fin13, EPermissionAction.View);
const CREATE_PARTNERS = composePermissionCode(EAuditModule.Fin03, EPermissionAction.Create);
const UPDATE_PARTNERS = composePermissionCode(EAuditModule.Fin03, EPermissionAction.Update);
const unauthenticated = () => HttpResponse.json({}, { status: 401 });

/** By default on Desktop: the side menu is on the page, not in the drawer. */
const renderApp = (route: string, locale: TLocale = 'vi', width = 1440) => {
  stubViewportWidth(width);
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const router = createMemoryRouter(routes, { initialEntries: [route] });
  // Strict, as `main.tsx` renders it: an effect that must run once runs twice here if it can.
  render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <I18nProvider locale={locale}>
          <ToastProvider>
            <RouterProvider router={router} />
          </ToastProvider>
        </I18nProvider>
      </QueryClientProvider>
    </StrictMode>,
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

const NO_ROLE = 'Tài khoản chưa có vai trò ở pháp nhân nào. Hãy liên hệ quản trị viên';
const NO_PERMISSION = 'Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên';
const RESIGNED =
  'Bạn đã nghỉ việc ở mọi pháp nhân nên chỉ xem được Hồ sơ của tôi. Nếu bạn đã đi làm lại, hãy báo bộ phận Nhân sự';
/** What the frame reads for whoever works; nothing of it may be asked for someone kept out. */
const FRAME_READS = [
  '/approvals/access',
  '/payroll-requests/pending-for-me',
  '/partner-code-changes/waiting-for-me',
  '/auth/companies',
];
/**
 * All that is read for someone who only has their profile: the requests of their own record are
 * part of it (FIN-01 UC 4.2 step 1, TASK-1353).
 */
const PROFILE_READS = [
  'GET /auth/me',
  'GET /auth/session',
  'GET /me/profile',
  'GET /me/payroll-requests',
];

/** Every call to the backend since the test began, as "GET /auth/me". */
let calls: string[] = [];
let checks: IScreenCheckInput[] = [];
const callsTo = (paths: string[]): string[] =>
  calls.filter((call) => paths.includes(call.split(' ')[1] ?? ''));

/** Fills `calls` and `checks` in the tests of a block; the backend refuses every screen check. */
const recordBackendCalls = (): void => {
  const recordCall = ({ request }: { request: Request }): void => {
    const [, path] = new URL(request.url).pathname.split('/api/backend');
    if (path) calls.push(`${request.method} ${path}`);
  };

  beforeEach(() => {
    calls = [];
    checks = [];
    server.use(
      http.post('*/api/backend/access/screen-checks', async ({ request }) => {
        checks.push((await request.json()) as IScreenCheckInput);
        return HttpResponse.json({ code: EApiErrorCode.PermissionDenied }, { status: 403 });
      }),
    );
    server.events.on('request:start', recordCall);
  });

  afterEach(() => {
    server.events.removeListener('request:start', recordCall);
    focusManager.setFocused(undefined);
    onlineManager.setOnline(true);
  });
};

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
    expect(await screen.findByRole('link', { name: 'Danh sách đề xuất gộp (3)' })).toHaveAttribute(
      'href',
      '/catalogs/partners/merge-suggestions',
    );
    const buttons = screen.getAllByRole('link', {
      name: /^(Danh sách đề xuất gộp|Nhập từ Excel|Thêm đối tác)/,
    });
    expect(buttons.map((button) => button.textContent)).toEqual([
      'Danh sách đề xuất gộp (3)',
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
    expect(screen.queryByRole('link', { name: /đề xuất gộp/i })).not.toBeInTheDocument();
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
    beSignedIn({ ...sessionUserFixture, permissions: [VIEW_PARTNERS, UPDATE_PARTNERS] });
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

  it('leads the address "Ghi đảo" had of its own to the entry it was about (UC 4.5)', async () => {
    beSignedIn({ ...sessionUserFixture, permissions: [VIEW_LEDGER] });
    const { router } = renderApp('/ledger/entries/je-1/reverse');

    expect(
      await screen.findByRole('heading', { level: 1, name: /^Chi tiết bút toán/ }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/ledger/entries/je-1');
    // Not a step of the history: "Back" would only lead here again.
    expect(router.state.historyAction).toBe('REPLACE');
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

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Đổi mật khẩu' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/change-password');
    // The way out for a user who will not change it now.
    expect(screen.getByRole('button', { name: 'Đăng xuất' })).toBeEnabled();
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
    const { router, queryClient } = renderApp('/profile');
    expect(await screen.findByRole('heading', { name: 'Hồ sơ của tôi' })).toBeInTheDocument();

    beGuest();
    await queryClient.invalidateQueries();

    expect(await screen.findByText(SESSION_ENDED)).toBeInTheDocument();
    expect(router.state.location).toMatchObject({
      pathname: '/login',
      search: '?reason=session-ended&next=%2Fprofile',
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
  const PASSWORD_DIALOG = { name: 'Đổi mật khẩu' };
  const findPasswordDialog = async () => screen.findByRole('dialog', PASSWORD_DIALOG);
  const expectNoPasswordDialog = (): void => {
    expect(screen.queryByRole('dialog', PASSWORD_DIALOG)).not.toBeInTheDocument();
  };
  const cancel = async (): Promise<void> =>
    userEvent.click(within(await findPasswordDialog()).getByRole('button', { name: 'Hủy' }));
  const fillInPasswords = async (): Promise<void> => {
    await userEvent.type(screen.getByLabelText('Mật khẩu hiện tại'), 'old-password1');
    await userEvent.type(screen.getByLabelText('Mật khẩu mới'), 'new-password1');
    await userEvent.type(screen.getByLabelText('Nhập lại mật khẩu mới'), 'new-password1');
  };
  const savePasswords = async (): Promise<void> =>
    userEvent.click(within(await findPasswordDialog()).getByRole('button', { name: 'Lưu' }));

  beforeAll(stubModalDialogs);

  it('opens from the account menu for a user without any permission, with the change of password over it (H09, H13)', async () => {
    beSignedIn({ ...sessionUserFixture, permissions: [] });
    const { router } = renderApp('/');
    const menu = await openAccountMenu();
    await userEvent.click(within(menu).getByRole('menuitem', { name: 'Hồ sơ của tôi' }));

    expect(await screen.findByRole('heading', { name: 'Hồ sơ của tôi' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/profile');
    expect(await screen.findByLabelText('Email')).toHaveValue('qc@mindra.vn');

    expectNoPasswordDialog();
    await userEvent.click(screen.getByRole('button', { name: 'Đổi mật khẩu' }));
    expect(await findPasswordDialog()).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/profile');

    await cancel();
    expectNoPasswordDialog();
    expect(router.state.location.pathname).toBe('/profile');
  });

  it('opens with the change of password from its old address, once (H16)', async () => {
    beSignedIn();
    const { router } = renderApp('/change-password');

    expect(await findPasswordDialog()).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Hồ sơ của tôi' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/profile');
    // The browser keeps the state over a reload: with none left, the dialog cannot open by itself.
    expect(router.state.location.state).toBeNull();

    await cancel();
    expectNoPasswordDialog();
    expect(router.state.location.pathname).toBe('/profile');
  });

  it('does not open the dialog again on Forward, left open by Back (E10)', async () => {
    beSignedIn({ ...sessionUserFixture, permissions: [VIEW_LEDGER] });
    const { router } = renderApp('/');
    expect(await screen.findByRole('heading', { name: 'Finny' })).toBeInTheDocument();
    await act(async () => router.navigate('/change-password'));
    expect(await findPasswordDialog()).toBeInTheDocument();

    await act(async () => router.navigate(-1));
    expect(await screen.findByRole('heading', { name: 'Finny' })).toBeInTheDocument();
    await act(async () => router.navigate(1));

    expect(await screen.findByRole('heading', { name: 'Hồ sơ của tôi' })).toBeInTheDocument();
    expectNoPasswordDialog();
  });

  it('keeps the notice of a login that asked for the change of password', async () => {
    beGuest();
    acceptLoginOf(sessionUserFixture, {
      code: ELoginNotice.NoRoleAtDefaultCompany,
      defaultCompanyName: 'Mindra',
    });
    renderApp('/login?next=%2Fchange-password');
    await logIn();

    expect(await findPasswordDialog()).toBeInTheDocument();
    expect(
      screen.getByText('Bạn không còn vai trò ở Mindra nên đang làm việc ở Hoàn Long'),
    ).toBeInTheDocument();
  });

  it('leaves for the login page after the change, and Back shows nothing of it (H15)', async () => {
    beSignedIn({ ...sessionUserFixture, permissions: [VIEW_LEDGER] });
    server.use(
      http.post('*/api/auth/change-password', () => {
        beGuest();
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { router } = renderApp('/');
    expect(await screen.findByRole('heading', { name: 'Finny' })).toBeInTheDocument();
    await act(async () => router.navigate('/profile'));
    await userEvent.click(await screen.findByRole('button', { name: 'Đổi mật khẩu' }));
    await findPasswordDialog();
    await fillInPasswords();
    await savePasswords();

    expect(
      await screen.findByText('Đã đổi mật khẩu. Hãy đăng nhập lại bằng mật khẩu mới'),
    ).toBeInTheDocument();
    await act(async () => router.navigate(-1));

    expect(await screen.findByLabelText('Mật khẩu')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
    expect(screen.queryByRole('heading', { name: 'Hồ sơ của tôi' })).not.toBeInTheDocument();
    expectNoPasswordDialog();
  });

  it('says that the session ended when the change is refused for it, asking nothing (R19)', async () => {
    beSignedIn();
    server.use(http.post('*/api/auth/change-password', unauthenticated));
    const { router } = renderApp('/change-password');
    await findPasswordDialog();
    await fillInPasswords();
    beGuest();
    await savePasswords();

    expect(await screen.findByText(SESSION_ENDED)).toBeInTheDocument();
    expect(router.state.location).toMatchObject({
      pathname: '/login',
      search: '?reason=session-ended&next=%2Fprofile',
    });
    expect(screen.getByLabelText('Email')).toHaveValue(sessionUserFixture.email);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('says so too when another request finds it ended while the dialog is being filled in', async () => {
    beSignedIn();
    const { router, queryClient } = renderApp('/change-password');
    await findPasswordDialog();
    await fillInPasswords();
    beGuest();
    server.use(http.get('*/api/backend/me/profile', unauthenticated));
    await act(async () => queryClient.invalidateQueries());

    expect(await screen.findByText(SESSION_ENDED)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('sends a guest to the login page', async () => {
    beGuest();
    const { router } = renderApp('/profile');
    expect(await screen.findByLabelText('Mật khẩu')).toBeInTheDocument();
    expect(router.state.location.search).toBe('?next=%2Fprofile');
  });
});

describe('Back over two visits of the profile in a row (FIN-01 UC 4.2, E10)', () => {
  const openChange = async () => {
    beSignedIn();
    const app = renderApp('/profile');
    await screen.findByRole('button', { name: 'Đổi mật khẩu' });
    await act(async () => app.router.navigate('/profile'));
    await userEvent.click(screen.getByRole('button', { name: 'Đổi mật khẩu' }));
    return app;
  };

  it('closes the change of password while nothing is typed', async () => {
    const { router } = await openChange();
    await act(async () => router.navigate(-1));

    expect(router.state.location.pathname).toBe('/profile');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('keeps it once something is typed (E17), and forgets that once the user leaves anyway', async () => {
    const { router } = await openChange();
    await userEvent.type(screen.getByLabelText('Mật khẩu hiện tại'), 'a');
    await act(async () => router.navigate(-1));

    // The page is the same: nothing is left, so nothing is asked and nothing is lost.
    expect(screen.queryByRole('button', { name: 'Vẫn rời đi' })).not.toBeInTheDocument();
    expect(screen.getByLabelText('Mật khẩu hiện tại')).toHaveValue('a');
    await userEvent.click(screen.getByRole('button', { name: 'Hủy' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Vẫn rời đi' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await userEvent.click(screen.getByRole('button', { name: 'Đổi mật khẩu' }));
    expect(screen.getByLabelText('Mật khẩu hiện tại')).toHaveValue('');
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
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('is changed on a screen of its own, outside the frame of the app (H17)', async () => {
    beSignedIn(temporaryUser);
    renderApp('/change-password');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Đổi mật khẩu' }),
    ).toBeInTheDocument();
    expect(screen.getByText(sessionUserFixture.email)).toBeInTheDocument();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
    expect(screen.queryByRole('banner')).not.toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Ngôn ngữ' })).toBeInTheDocument();
  });

  it('keeps the screen closed on Back after its logout (H18)', async () => {
    beSignedIn(temporaryUser);
    server.use(
      http.post('*/api/auth/logout', () => {
        beGuest();
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { router } = renderApp('/change-password');
    await userEvent.click(await screen.findByRole('button', { name: 'Đăng xuất' }));
    expect(await screen.findByLabelText('Mật khẩu')).toBeInTheDocument();
    expect(router.state.location).toMatchObject({ pathname: '/login', search: '' });

    await act(async () => router.navigate(-1));

    expect(screen.getByLabelText('Mật khẩu')).toBeInTheDocument();
    expect(screen.queryByText(TEMPORARY)).not.toBeInTheDocument();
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
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));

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
      await screen.findByText(
        /^Vai trò của bạn tại Hoàn Long chưa có màn hình nào ở bản hiện tại\./,
      ),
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

describe('someone who resigned everywhere (FIN-01 QT-43.4 e, UC 4.1 5c)', () => {
  const NOTICE: ILoginNotice = { code: ELoginNotice.Resigned, defaultCompanyName: null };
  const VIEW_USERS = composePermissionCode(EAuditModule.Fin01, EPermissionAction.View);
  const workingUser = { ...sessionUserFixture, permissions: [VIEW_USERS] };
  const resignedUser = { ...sessionUserFixture, activeCompany: null, hasResigned: true };
  const PENDING = [pendingApprovalFixture, { ...pendingApprovalFixture, id: 'par-2' }];
  const refuse = () =>
    HttpResponse.json({ code: EApiErrorCode.ResignedProfileOnly }, { status: 403 });
  /** From now on the backend answers as after the resignation: all but the profile is refused. */
  const resign = (): void => {
    server.use(
      http.get('*/api/backend/auth/me', () => HttpResponse.json(resignedUser)),
      http.get('*/api/backend/auth/session', refuse),
      ...FRAME_READS.map((path) => http.get(`*/api/backend${path}`, refuse)),
      http.get('*/api/backend/users', refuse),
      http.get('*/api/backend/users/:id', refuse),
      http.post('*/api/backend/auth/active-company', refuse),
    );
  };

  const expectOnlyProfile = async (router: ReturnType<typeof renderApp>['router']) => {
    expect(await screen.findByRole('heading', { name: 'Hồ sơ của tôi' })).toBeInTheDocument();
    expect(await screen.findAllByText(RESIGNED)).toHaveLength(1);
    expect(router.state.location.pathname).toBe('/profile');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(
      within(screen.getByRole('navigation', { name: 'Menu chính' })).queryAllByRole('link'),
    ).toEqual([]);
  };

  recordBackendCalls();

  it('opens the profile after a login, with nothing else in the frame, and reads nothing else (H49, E71)', async () => {
    beGuest();
    acceptLoginOf(resignedUser, NOTICE);
    // Asked for on the way to the login page, and not opened (E74).
    const { router, queryClient } = renderApp('/login?next=%2Fsystem%2Fusers');
    await logIn();

    await expectOnlyProfile(router);
    expect(screen.queryByText('HL · Hoàn Long')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Đổi mật khẩu' })).not.toBeInTheDocument();
    const menu = await openAccountMenu();
    const items = within(menu).getAllByRole('menuitem');
    expect(items.map((item) => item.textContent)).toEqual(['Hồ sơ của tôi', 'Đăng xuất']);

    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(new Set(calls)).toEqual(new Set(PROFILE_READS));
  });

  it('says so in English as well (H54)', async () => {
    beSignedIn(resignedUser);
    renderApp('/profile', 'en');

    expect(
      await screen.findByText(
        'You have left every company, so you can only view My profile. If you have returned to work, please tell the HR department',
      ),
    ).toBeInTheDocument();
  });

  it('keeps to the profile after a reload (H50)', async () => {
    beSignedIn(resignedUser);
    const { router } = renderApp('/profile');

    await expectOnlyProfile(router);
    expect(checks).toEqual([]);
  });

  it.each(['/', '/change-password', '/catalogs/no-such-page', '/system/payroll-approvals'])(
    'leads from %s to the profile, telling the server nothing: no cell is asked for there (H52)',
    async (route) => {
      beSignedIn(resignedUser);
      const { router, queryClient } = renderApp(route);

      await expectOnlyProfile(router);
      // No way to a change of password there either (US-05 R18).
      expect(screen.queryByRole('button', { name: 'Đổi mật khẩu' })).not.toBeInTheDocument();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      await waitFor(() => expect(queryClient.isFetching()).toBe(0));
      expect(new Set(calls)).toEqual(new Set(PROFILE_READS));
    },
  );

  it.each([
    ['/system/users', EAuditModule.Fin01],
    ['/catalogs/partners/pt-1/edit', EAuditModule.Fin03],
    ['/ledger/journal?from=2026-12-01', EAuditModule.Fin13],
    // The router opens a page whatever the case of its address.
    ['/System/Users', EAuditModule.Fin01],
  ])(
    'leads from %s to the profile, telling the server once of the page opened (E78, E82)',
    async (route, module) => {
      beSignedIn(resignedUser);
      const { router, queryClient } = renderApp(route);

      await expectOnlyProfile(router);
      await waitFor(() => expect(queryClient.isFetching()).toBe(0));
      await act(async () => {
        focusManager.setFocused(false);
        focusManager.setFocused(true);
        await queryClient.invalidateQueries();
      });

      const [path] = route.split('?');
      expect(checks).toEqual([{ module, action: EPermissionAction.View, path }]);
      // The page itself never showed, so it read nothing.
      expect(new Set(calls)).toEqual(new Set([...PROFILE_READS, 'POST /access/screen-checks']));
    },
  );

  it('shows nothing when that report is over the limit, and does not send it again (E79)', async () => {
    beSignedIn(resignedUser);
    let reports = 0;
    server.use(
      http.post('*/api/backend/access/screen-checks', () => {
        reports += 1;
        return HttpResponse.json({ code: EApiErrorCode.RateLimited }, { status: 429 });
      }),
    );
    const { router, queryClient } = renderApp('/system/users');

    await expectOnlyProfile(router);
    await waitFor(() => expect(reports).toBe(1));
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    await expectOnlyProfile(router);
    expect(reports).toBe(1);
  });

  it('stays on the profile on Back: the page refused left no entry (E75)', async () => {
    beSignedIn(resignedUser);
    const { router } = renderApp('/profile');
    await expectOnlyProfile(router);
    await act(async () => router.navigate('/system/users'));
    await expectOnlyProfile(router);

    await act(async () => router.navigate(-1));

    await expectOnlyProfile(router);
  });

  it('is not sent to change a temporary password (E67)', async () => {
    beGuest();
    acceptLoginOf({ ...resignedUser, mustChangePassword: true }, NOTICE);
    const { router } = renderApp('/login');
    await logIn();
    await expectOnlyProfile(router);

    await act(async () => router.navigate('/change-password'));

    await expectOnlyProfile(router);
    expect(screen.queryByText(/mật khẩu tạm/)).not.toBeInTheDocument();
  });

  it('logs out to the login page, with no question and no session message (H53)', async () => {
    beSignedIn(resignedUser);
    server.use(
      http.post('*/api/auth/logout', () => {
        beGuest();
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { router } = renderApp('/profile');
    const menu = await openAccountMenu();
    await userEvent.click(within(menu).getByRole('menuitem', { name: 'Đăng xuất' }));

    expect(await screen.findByLabelText('Mật khẩu')).toBeInTheDocument();
    expect(router.state.location).toMatchObject({ pathname: '/login', search: '' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByText(SESSION_ENDED)).not.toBeInTheDocument();
  });

  it('leaves for the profile at the next page asked for, and comes back after returning to work (H55, H56)', async () => {
    beSignedIn(workingUser);
    const { router } = renderApp('/system/users');
    expect(await screen.findByRole('heading', { name: 'Người dùng' })).toBeInTheDocument();
    const [person] = await screen.findAllByRole<HTMLAnchorElement>('link', {
      name: userListItemFixture.name,
    });
    if (!person) throw new Error('The list shows no user to open');

    resign();
    await userEvent.click(person);

    await expectOnlyProfile(router);
    expect(screen.queryByText(SESSION_ENDED)).not.toBeInTheDocument();
    expect(screen.queryByText('HL · Hoàn Long')).not.toBeInTheDocument();
    // The session check of that page was refused before it read anything, which the server does not
    // log: the page is reported, for the one line it has to leave (US-13 E39).
    await waitFor(() => expect(checks).toHaveLength(1));
    expect(checks[0]).toMatchObject({ module: EAuditModule.Fin01, path: person.pathname });

    // A record works again, and the page is loaded again.
    cleanup();
    server.resetHandlers();
    beSignedIn(workingUser);
    renderApp('/system/users');
    expect(await screen.findAllByRole('link', { name: userListItemFixture.name })).not.toEqual([]);
    expect(screen.getByText('HL · Hoàn Long')).toBeInTheDocument();
    expect(screen.queryByText(RESIGNED)).not.toBeInTheDocument();
  });

  it('does not report a page behind a permission gate that was open when the refusal came (E78)', async () => {
    beSignedIn({ ...sessionUserFixture, permissions: [VIEW_PARTNERS] });
    const { router, queryClient } = renderApp('/catalogs/partners');
    const search = await screen.findByRole('searchbox');

    resign();
    server.use(
      http.get('*/api/backend/partners', () =>
        HttpResponse.json({ code: EApiErrorCode.ResignedProfileOnly }, { status: 403 }),
      ),
    );
    await userEvent.type(search, 'x');

    await expectOnlyProfile(router);
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(checks).toEqual([]);
  });

  it('drops the refusal of a change of company along with the page (E80)', async () => {
    beSignedIn(workingUser);
    server.use(
      http.get('*/api/backend/auth/companies', () =>
        HttpResponse.json([hoanLongFixture, mindraFixture]),
      ),
    );
    const { router, queryClient } = renderApp('/system/users');
    await userEvent.click(await screen.findByRole('button', { name: /HL · Hoàn Long/ }));

    resign();
    await userEvent.click(screen.getByRole('menuitemradio', { name: /MDR · Mindra/ }));

    await expectOnlyProfile(router);
    await waitFor(() => {
      expect(queryClient.isMutating()).toBe(0);
      expect(queryClient.isFetching()).toBe(0);
    });
    await expectOnlyProfile(router);
    // The sentence of this page alone (issue #121): it is a status, as any other notice would be.
    expect(within(screen.getByRole('main')).getAllByRole('status')).toHaveLength(1);
    expect(checks).toEqual([]);
  });

  it.each([
    ['the save itself is refused', 'save'],
    ['a read of the frame is refused while the question of 5a is open', 'question'],
  ])(
    'leaves cells not saved for the profile, asking and reporting nothing, when %s (E81)',
    async (_what, way) => {
      beSignedIn(workingUser);
      server.use(
        http.get('*/api/backend/roles', () => HttpResponse.json(roleMatrixPageFixture)),
        http.post('*/api/backend/roles/:role/matrix/preview', refuse),
      );
      const { router, queryClient } = renderApp('/system/roles');
      const [box] = await screen.findAllByRole('checkbox', { checked: false });
      if (!box) throw new Error('The matrix has no cell to switch on');
      await userEvent.click(box);
      expect(screen.getByText(/ô chưa lưu/)).toBeInTheDocument();

      resign();
      if (way === 'save') {
        await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));
      } else {
        await act(async () => router.navigate('/system/users'));
        expect(screen.getByRole('dialog')).toBeInTheDocument();
        await act(async () => queryClient.invalidateQueries({ queryKey: ['access'] }));
      }

      await expectOnlyProfile(router);
      await waitFor(() => expect(queryClient.isFetching()).toBe(0));
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(checks).toEqual([]);
      // Nothing holds the way any more: a later address is one opened, and reported.
      await act(async () => router.navigate('/system/roles'));
      await expectOnlyProfile(router);
      await waitFor(() => expect(checks).toHaveLength(1));
    },
  );

  it('stops the data of the frame once it is refused, whoever asked first (E72, E73)', async () => {
    beSignedIn(workingUser);
    server.use(
      http.get('*/api/backend/approvals/access', () => HttpResponse.json({ isVisible: true })),
      http.get('*/api/backend/payroll-requests/pending-for-me', () => HttpResponse.json(PENDING)),
      http.get('*/api/backend/partner-code-changes/waiting-for-me', () =>
        HttpResponse.json([partnerCodeChangeAtChiefAccountantFixture]),
      ),
    );
    const { router, queryClient } = renderApp('/');
    const account = await screen.findByRole('button', {
      name: `${ACCOUNT}, 3 đề nghị chờ tôi duyệt`,
    });
    await userEvent.click(account);
    expect(screen.getByRole('menuitem', { name: /^Đề nghị chờ tôi duyệt/ })).toBeInTheDocument();
    const visited: string[] = [];
    router.subscribe(({ location }) => visited.push(location.pathname));
    const regainFocus = async (): Promise<void> => {
      await act(async () => {
        focusManager.setFocused(false);
        focusManager.setFocused(true);
        await Promise.resolve();
      });
      await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    };

    resign();
    calls = [];
    await regainFocus();

    await expectOnlyProfile(router);
    // Each read that was on its way is refused once, and none is asked again.
    const refused = callsTo(FRAME_READS);
    expect(refused.length).toBeGreaterThan(0);
    expect(new Set(refused).size).toBe(refused.length);
    expect(new Set(visited)).toEqual(new Set(['/profile']));
    expect(screen.queryByText(/Đề nghị chờ tôi duyệt/)).not.toBeInTheDocument();
    // Without the count on the button, too.
    expect(screen.getByRole('button', { name: ACCOUNT })).toBeInTheDocument();

    calls = [];
    await regainFocus();
    await regainFocus();
    await regainFocus();
    expect(callsTo(FRAME_READS)).toEqual([]);
    expect(checks).toEqual([]);
  });

  it('runs as before with a backend that does not send the field (E70)', async () => {
    beGuest();
    const { hasResigned: _hasResigned, ...sent } = resignedUser;
    server.use(
      http.post('*/api/auth/login', () => {
        server.use(http.get('*/api/backend/auth/me', () => HttpResponse.json(sent)));
        return HttpResponse.json({ user: sent, notice: NOTICE });
      }),
    );
    const { router } = renderApp('/login');
    await logIn();

    expect(await screen.findByText(RESIGNED)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/profile');
    expect(screen.queryByText(NO_ROLE)).not.toBeInTheDocument();
    // After that page nothing tells them from someone without a role (5b).
    await act(async () => router.navigate('/'));
    expect(await screen.findByText(NO_ROLE)).toBeInTheDocument();
    expect(screen.queryByText(RESIGNED)).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/profile');
  });

  /** The addresses of the pages in the frame, parameters as declared. */
  const listPaths = (entries: RouteObject[], parent = ''): string[] =>
    entries.flatMap(({ path = '', index, element, children }) => {
      const own = path.startsWith('/') ? path : `${parent}/${path}`.replace(/\/$/, '');
      if (children) return listPaths(children, path ? own : parent);
      return element === undefined ? [] : [index ? parent || '/' : own];
    });

  it('knows the module of every page, or that it needs no cell', () => {
    const withoutModule = listPaths(routes).filter((path) => findScreenModule(path) === null);

    expect(withoutModule.sort()).toEqual(
      [
        '/',
        '/*',
        '/login',
        '/profile',
        '/change-password',
        '/catalogs/partners/code-changes/:changeId',
        APP_PATHS.payrollApprovals,
        APP_PATHS.ceoApprovals,
      ].sort(),
    );
  });
});

describe('a user without a role at any company (FIN-01 UC 4.1 5b)', () => {
  const NOTICE: ILoginNotice = { code: ELoginNotice.NoActiveRole, defaultCompanyName: null };
  const TEMPORARY = 'Bạn đang dùng mật khẩu tạm. Hãy đổi mật khẩu trước khi tiếp tục';
  const VIEW_USERS = composePermissionCode(EAuditModule.Fin01, EPermissionAction.View);
  const noRoleUser = { ...sessionUserFixture, activeCompany: null };
  const viewCheck = (module: EAuditModule, path: string): IScreenCheckInput => ({
    module,
    action: EPermissionAction.View,
    path,
  });
  const USERS_CHECK = viewCheck(EAuditModule.Fin01, '/system/users');

  type TApp = ReturnType<typeof renderApp>;

  /** On the profile, told of 5b once, with nothing in the side menu. */
  const expectProfile = async ({ router, queryClient }: TApp): Promise<void> => {
    expect(await screen.findByRole('heading', { name: 'Hồ sơ của tôi' })).toBeInTheDocument();
    expect(await screen.findAllByText(NO_ROLE)).toHaveLength(1);
    expect(router.state.location.pathname).toBe('/profile');
    expect(
      within(screen.getByRole('navigation', { name: 'Menu chính' })).queryAllByRole('link'),
    ).toEqual([]);
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
  };
  const expectNoDialog = (): void => {
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  };
  const closeDialog = async (): Promise<void> => {
    await userEvent.click(
      within(screen.getByRole('dialog', { name: NO_PERMISSION })).getByRole('button', {
        name: 'Đóng',
      }),
    );
    expectNoDialog();
  };
  const goTo = async ({ router }: TApp, to: string | number): Promise<void> =>
    act(async () => (typeof to === 'number' ? router.navigate(to) : router.navigate(to)));

  beforeAll(stubModalDialogs);
  recordBackendCalls();

  it('opens the profile after a login whatever ?next says, and nothing else (H61, E101)', async () => {
    beGuest();
    acceptLoginOf(noRoleUser, NOTICE);
    const app = renderApp('/login?next=%2Fsystem%2Fusers');
    await logIn();

    await expectProfile(app);
    expectNoDialog();
    // The header of the frame, above the one of the page.
    expect(screen.getAllByRole('banner')[0]).not.toHaveTextContent('Hoàn Long');
    const menu = await openAccountMenu();
    const items = within(menu).getAllByRole('menuitem');
    expect(items.map((item) => item.textContent)).toEqual(['Hồ sơ của tôi', 'Đăng xuất']);

    await goTo(app, '/login?next=%2Fsystem%2Fusers');
    await expectProfile(app);
    expectNoDialog();
    expect(new Set(calls)).toEqual(new Set(PROFILE_READS));
  });

  it.each([
    ['/system/users', EAuditModule.Fin01],
    ['/System/Users', EAuditModule.Fin01],
    ['/catalogs/partners/pt-1/edit', EAuditModule.Fin03],
    ['/ledger/journal?from=2026-12-01', EAuditModule.Fin13],
  ])(
    'leads from %s to the profile with one dialog, reporting the page once (H62, E91, E95, E100)',
    async (route, module) => {
      beSignedIn(noRoleUser);
      const app = renderApp(route);

      await expectProfile(app);
      expect(screen.getAllByRole('dialog')).toHaveLength(1);
      await closeDialog();
      const leaveAndComeBack = async (): Promise<void> =>
        act(async () => {
          focusManager.setFocused(false);
          focusManager.setFocused(true);
          onlineManager.setOnline(false);
          onlineManager.setOnline(true);
          await app.queryClient.invalidateQueries();
        });
      await leaveAndComeBack();
      await leaveAndComeBack();
      await leaveAndComeBack();

      await expectProfile(app);
      expectNoDialog();
      const [path = ''] = route.split('?');
      expect(checks).toEqual([viewCheck(module, path)]);
      // The page itself never showed, so it read nothing.
      expect(new Set(calls)).toEqual(new Set([...PROFILE_READS, 'POST /access/screen-checks']));
    },
  );

  it.each([
    '/',
    APP_PATHS.ceoApprovals,
    APP_PATHS.payrollApprovals,
    '/catalogs/partners/code-changes/pcc-1',
    '/khong-co-trang',
    '/cash',
  ])(
    'leads from %s to the profile with one dialog, with nothing to report (H64, E92, E93)',
    async (route) => {
      beSignedIn(noRoleUser);
      const app = renderApp(route);

      await expectProfile(app);
      expect(screen.getAllByRole('dialog', { name: NO_PERMISSION })).toHaveLength(1);
      expect(new Set(calls)).toEqual(new Set(PROFILE_READS));
    },
  );

  it('keeps the sentence and not the dialog after a reload (H63, E98)', async () => {
    beSignedIn(noRoleUser);
    const app = renderApp('/system/users');
    await expectProfile(app);
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    cleanup();
    const reloaded = renderApp(app.router.state.location.pathname);

    await expectProfile(reloaded);
    expectNoDialog();
    expect(checks).toHaveLength(1);
  });

  it('shows the dialog and reports again at every page opened, not on Back or Forward (E96, E99)', async () => {
    beSignedIn(noRoleUser);
    const app = renderApp('/profile');
    await expectProfile(app);
    await goTo(app, '/system/users');
    await expectProfile(app);
    await closeDialog();

    await goTo(app, -1);
    await expectProfile(app);
    expectNoDialog();
    await goTo(app, 1);
    await expectProfile(app);
    expectNoDialog();
    expect(checks).toEqual([USERS_CHECK]);

    await goTo(app, '/system/users');
    await expectProfile(app);
    await closeDialog();
    await goTo(app, '/catalogs/partners');
    await expectProfile(app);
    await closeDialog();
    expect(checks).toEqual([
      USERS_CHECK,
      USERS_CHECK,
      viewCheck(EAuditModule.Fin03, '/catalogs/partners'),
    ]);
  });

  it('closes the dialog on Escape and stays on the profile (E97)', async () => {
    beSignedIn(noRoleUser);
    const app = renderApp('/system/users');
    await expectProfile(app);

    await userEvent.keyboard('{Escape}');

    expectNoDialog();
    await expectProfile(app);
  });

  it('opens the change of password from the profile and by its address (H65, US-05 H16)', async () => {
    beSignedIn(noRoleUser);
    const app = renderApp('/profile');
    await expectProfile(app);
    const cancelChange = async (): Promise<void> => {
      const dialog = await screen.findByRole('dialog', { name: 'Đổi mật khẩu' });
      await userEvent.click(within(dialog).getByRole('button', { name: 'Hủy' }));
      expectNoDialog();
      await expectProfile(app);
    };

    await userEvent.click(screen.getByRole('button', { name: 'Đổi mật khẩu' }));
    await cancelChange();
    await goTo(app, '/change-password');
    await cancelChange();

    expect(checks).toEqual([]);
  });

  it.each([
    ['/Profile', '/Profile', []],
    ['/profile/', '/profile/', []],
    ['/profile?x=1', '/profile', []],
    ['/CHANGE-PASSWORD', '/profile', ['Đổi mật khẩu']],
  ])('opens %s as the router matches it (E94)', async (route, pathname, dialogs) => {
    beSignedIn(noRoleUser);
    const { router } = renderApp(route);

    expect(await screen.findByRole('heading', { name: 'Hồ sơ của tôi' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(pathname);
    const titles = screen
      .queryAllByRole('dialog')
      .map((dialog) => within(dialog).getByRole('heading').textContent);
    expect(titles).toEqual(dialogs);
    expect(checks).toEqual([]);
  });

  it('says both sentences in English as well (H67)', async () => {
    beSignedIn(noRoleUser);
    renderApp('/system/users', 'en');

    const dialog = await screen.findByRole('dialog', {
      name: 'You do not have permission to do this. Contact your administrator',
    });
    expect(within(dialog).getByRole('button', { name: 'Close' })).toBeInTheDocument();
    expect(
      screen.getByText(
        'Your account has no role at any company yet. Please contact an administrator',
      ),
    ).toBeInTheDocument();
  });

  it('is sent to change a temporary password first, without the dialog (E102)', async () => {
    const temporaryUser = { ...noRoleUser, mustChangePassword: true };
    beGuest();
    acceptLoginOf(temporaryUser, NOTICE);
    const app = renderApp('/login');
    await logIn();

    const expectChangeOfPassword = async (): Promise<void> => {
      expect(await screen.findByText(TEMPORARY)).toBeInTheDocument();
      expect(app.router.state.location.pathname).toBe('/change-password');
      expectNoDialog();
    };
    await expectChangeOfPassword();
    await goTo(app, '/');
    await expectChangeOfPassword();
    await goTo(app, '/system/users');
    await expectChangeOfPassword();
    await goTo(app, '/profile');
    await expectChangeOfPassword();
    expect(screen.queryByText(NO_ROLE)).not.toBeInTheDocument();
    expect(checks).toEqual([]);
  });

  it('opens the profile at the login after the last role is gone, and closes the pages seen before (H68, E103)', async () => {
    beSignedIn({ ...sessionUserFixture, permissions: [VIEW_USERS] });
    const app = renderApp('/system/users');
    await screen.findAllByRole('link', { name: userListItemFixture.name });
    await goTo(app, '/system');
    beGuest();
    server.use(http.get('*/api/backend/users', unauthenticated));
    await goTo(app, '/system/users?page=2');
    expect(await screen.findByText(SESSION_ENDED)).toBeInTheDocument();

    acceptLoginOf(noRoleUser, NOTICE);
    calls = [];
    await userEvent.clear(await screen.findByLabelText('Email'));
    await logIn();
    await expectProfile(app);
    expectNoDialog();
    expect(checks).toEqual([]);

    await goTo(app, -2);

    await expectProfile(app);
    await closeDialog();
    expect(screen.queryByText(userListItemFixture.name)).not.toBeInTheDocument();
    expect(checks).toEqual([USERS_CHECK]);
    expect(callsTo(['/users', ...FRAME_READS])).toEqual([]);
  });

  it('logs out, and shows nothing of the profile on Back (E104)', async () => {
    beSignedIn(noRoleUser);
    server.use(
      http.post('*/api/auth/logout', () => {
        beGuest();
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const app = renderApp('/profile');
    await expectProfile(app);
    await goTo(app, '/system/users');
    await closeDialog();
    const menu = await openAccountMenu();
    await userEvent.click(within(menu).getByRole('menuitem', { name: 'Đăng xuất' }));
    expect(await screen.findByLabelText('Mật khẩu')).toBeInTheDocument();
    expectNoDialog();

    await goTo(app, -1);

    expect(await screen.findByLabelText('Mật khẩu')).toBeInTheDocument();
    expect(app.router.state.location.pathname).toBe('/login');
    expect(screen.queryByText(NO_ROLE)).not.toBeInTheDocument();
    expectNoDialog();
  });

  it.each([
    ['after closing the dialog', true],
    ['with the dialog open', false],
  ])('reads 5c alone once found to have resigned, %s (E105)', async (_when, isClosedFirst) => {
    beSignedIn(noRoleUser);
    server.use(
      http.patch('*/api/backend/me/profile', () =>
        HttpResponse.json({ code: EApiErrorCode.ResignedProfileOnly }, { status: 403 }),
      ),
    );
    const app = renderApp('/system/users');
    await expectProfile(app);
    if (isClosedFirst) await closeDialog();

    const phone = await screen.findByLabelText('Số điện thoại');
    await userEvent.clear(phone);
    await userEvent.type(phone, '0912345678');
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    expect(await screen.findByText(RESIGNED)).toBeInTheDocument();
    expect(screen.queryByText(NO_ROLE)).not.toBeInTheDocument();
    expectNoDialog();
    expect(screen.getByLabelText('Số điện thoại')).toHaveAttribute('readonly');
    expect(checks).toHaveLength(1);
  });

  it('finds nothing in the drawer of a phone either (E106)', async () => {
    beSignedIn(noRoleUser);
    renderApp('/system/users', 'vi', 390);
    await screen.findByText(NO_ROLE);
    await closeDialog();

    await userEvent.click(screen.getByRole('button', { name: 'Mở menu' }));

    const drawer = screen.getByRole('dialog', { name: 'Menu chính' });
    expect(within(drawer).queryAllByRole('link')).toEqual([]);
  });

  it('finds nothing in the side menu of a tablet, and closes the dialog there (E106)', async () => {
    beSignedIn(noRoleUser);
    const app = renderApp('/system/users', 'vi', 768);

    await expectProfile(app);
    await closeDialog();
  });

  it.each([
    ['429', () => HttpResponse.json({ code: EApiErrorCode.RateLimited }, { status: 429 })],
    ['500', () => HttpResponse.json({}, { status: 500 })],
    ['a network failure', () => HttpResponse.error()],
    ['no answer', async () => delay('infinite')],
  ])('shows the dialog alone when the report meets %s, sent once (R64)', async (_what, answer) => {
    beSignedIn(noRoleUser);
    server.use(http.post('*/api/backend/access/screen-checks', answer));
    const app = renderApp('/system/users');

    expect(await screen.findByRole('dialog', { name: NO_PERMISSION })).toBeInTheDocument();
    expect(await screen.findByText(NO_ROLE)).toBeInTheDocument();
    await waitFor(() => expect(callsTo(['/access/screen-checks'])).toHaveLength(1));
    await act(async () => app.queryClient.invalidateQueries());

    expect(app.router.state.location.pathname).toBe('/profile');
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(callsTo(['/access/screen-checks'])).toHaveLength(1);
  });
});

describe('those the pages of 5b are not for (FIN-01 UC 4.1)', () => {
  recordBackendCalls();

  it('leads a user of a company without the cell to the home page, not to the profile (R65)', async () => {
    beSignedIn({ ...sessionUserFixture, permissions: [VIEW_PARTNERS] });
    const { router } = renderApp('/system/users');

    expect(await screen.findByRole('dialog')).toHaveTextContent(NO_PERMISSION);
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    await userEvent.click(screen.getByRole('button', { name: 'Đóng' }));
    expect(sideMenuLabels()).toContain('Danh mục');
    expect(screen.queryByText(NO_ROLE)).not.toBeInTheDocument();
  });

  it('opens the home page and the profile to a role without any cell (R65)', async () => {
    beSignedIn({ ...sessionUserFixture, permissions: [] });
    const { router } = renderApp('/');
    expect(await screen.findByText(/chưa có màn hình nào/)).toBeInTheDocument();
    expect(sideMenuLabels()).toContain('Tổng quan');

    await act(async () => router.navigate('/profile'));

    expect(await screen.findByRole('heading', { name: 'Hồ sơ của tôi' })).toBeInTheDocument();
    expect(screen.queryByText(NO_ROLE)).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('leaves a user of an inactive company to view it (R66)', async () => {
    beSignedIn({
      ...sessionUserFixture,
      activeCompany: { ...hoanLongFixture, isActive: false },
      permissions: [VIEW_PARTNERS],
    });
    const { router } = renderApp('/');
    expect(await screen.findByRole('heading', { name: 'Finny' })).toBeInTheDocument();

    await act(async () => router.navigate('/catalogs/partners'));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Danh bạ đối tác' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/catalogs/partners');
    expect(screen.queryByText(NO_ROLE)).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(checks).toEqual([]);
  });

  it.each([
    ['/system/users', 1],
    ['/', 0],
    ['/change-password', 0],
  ])(
    'tells someone who resigned only that when they open %s (R67, issue #121)',
    async (route, reports) => {
      beSignedIn({ ...sessionUserFixture, activeCompany: null, hasResigned: true });
      const { router, queryClient } = renderApp(route);

      expect(await screen.findAllByText(RESIGNED)).toHaveLength(1);
      expect(router.state.location.pathname).toBe('/profile');
      expect(screen.queryByText(NO_ROLE)).not.toBeInTheDocument();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      await waitFor(() => expect(queryClient.isFetching()).toBe(0));
      expect(checks).toHaveLength(reports);
    },
  );

  it('sends a guest to the login page with the page asked for (R68)', async () => {
    beGuest();
    const { router } = renderApp('/system/users');

    expect(await screen.findByLabelText('Mật khẩu')).toBeInTheDocument();
    expect(router.state.location).toMatchObject({
      pathname: '/login',
      search: '?next=%2Fsystem%2Fusers',
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(checks).toEqual([]);
  });
});
