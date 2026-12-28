import { StrictMode } from 'react';

import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EPermissionAction,
} from '@finny/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { SessionGate } from '@/features/auth';
import { I18nProvider } from '@/i18n';
import {
  hoanLongFixture,
  mindraFixture,
  roleMatrixPageFixture,
  server,
  sessionUserFixture,
  stubViewportWidth,
} from '@/test-utils';
import { ToastProvider } from '@mindra-ui';

import { routes } from './router';

import type { IScreenCheckInput } from '@finny/shared';
import type { RouteObject } from 'react-router';

const { InvalidRefreshToken, ResignedProfileOnly, SessionEndedByRoleChange } = EApiErrorCode;

/** The two sentences of UC 4.1, 6a. */
const ENDED = 'Phiên đăng nhập đã kết thúc. Hãy đăng nhập lại';
const ROLE_CHANGED =
  'Phiên đăng nhập đã kết thúc vì vai trò của bạn vừa thay đổi. Hãy đăng nhập lại';
const CONNECTION_LOST = 'Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại';
const ACCOUNT = `Tài khoản ${sessionUserFixture.name}`;
const VIEW_USERS = composePermissionCode(EAuditModule.Fin01, EPermissionAction.View);
const VIEW_CATALOGS = composePermissionCode(EAuditModule.Fin02, EPermissionAction.View);
const signedInUser = { ...sessionUserFixture, permissions: [VIEW_USERS, VIEW_CATALOGS] };
const otherUser = { ...signedInUser, id: 'u-2', name: 'Phạm Bình', email: 'binh@mindra.vn' };

const renderApp = (route = '/') => {
  stubViewportWidth(1440);
  // nuqs reads the search params of the window as well as the router's.
  window.history.replaceState(null, '', route);
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const router = createMemoryRouter(routes, { initialEntries: [route] });
  render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <I18nProvider locale="vi">
          <ToastProvider>
            <RouterProvider router={router} />
          </ToastProvider>
        </I18nProvider>
      </QueryClientProvider>
    </StrictMode>,
  );
  const go = async (to: string | number): Promise<void> =>
    act(async () => (typeof to === 'number' ? router.navigate(to) : router.navigate(to)));
  const settle = async (): Promise<void> => waitFor(() => expect(queryClient.isFetching()).toBe(0));
  return { router, queryClient, go, settle };
};

const beSignedIn = (user = signedInUser): void =>
  server.use(http.get('*/api/backend/auth/me', () => HttpResponse.json(user)));

/** The backend ended the session: every request is refused, and the refresh with `code`. */
const endSession = (code: EApiErrorCode = InvalidRefreshToken): void =>
  server.use(
    http.all('*/api/backend/*', () => HttpResponse.json({}, { status: 401 })),
    http.post('*/api/auth/refresh', () => HttpResponse.json({ code }, { status: 401 })),
  );

/** Logging out drops the cookies: after it, this browser holds no session at all. */
const acceptLogout = (): void =>
  server.use(
    http.post('*/api/auth/logout', () => {
      endSession(EApiErrorCode.Unauthenticated);
      return new HttpResponse(null, { status: 204 });
    }),
  );

const acceptLogin = (user = signedInUser): void =>
  server.use(
    http.post('*/api/auth/login', () => {
      server.resetHandlers();
      beSignedIn(user);
      acceptLogout();
      return HttpResponse.json({ user, notice: null });
    }),
  );

const logIn = async (email: string): Promise<void> => {
  const box = await screen.findByLabelText('Email');
  await userEvent.clear(box);
  await userEvent.type(box, email);
  await userEvent.type(screen.getByLabelText('Mật khẩu'), 'password123');
  await userEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }));
};

const logOut = async (account = ACCOUNT): Promise<void> => {
  await userEvent.click(await screen.findByRole('button', { name: account }));
  await userEvent.click(screen.getByRole('menuitem', { name: 'Đăng xuất' }));
  expect(await screen.findByLabelText('Mật khẩu')).toBeInTheDocument();
};

const clickMenu = async (name: string): Promise<void> => {
  const menu = await screen.findByRole('navigation', { name: 'Menu chính' });
  await userEvent.click(await within(menu).findByRole('link', { name }));
};

const openHome = async () => {
  const app = renderApp('/');
  expect(await screen.findByRole('heading', { name: 'Finny' })).toBeInTheDocument();
  await app.settle();
  return app;
};

const expectLogin = async (text: string, email = signedInUser.email): Promise<void> => {
  expect(await screen.findByText(text)).toBeInTheDocument();
  expect(screen.getAllByRole('status')).toHaveLength(1);
  expect(screen.getByLabelText('Email')).toHaveValue(email);
  expect(screen.getByLabelText('Mật khẩu')).toHaveValue('');
  expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
};

/** Every call to the backend, as "GET /auth/session". */
let calls: string[];
const recordCall = ({ request }: { request: Request }): void => {
  const [, path] = new URL(request.url).pathname.split('/api/backend');
  if (path) calls.push(`${request.method} ${path}`);
};
const CHECK = 'GET /auth/session';
const checkCount = (): number => calls.filter((call) => call === CHECK).length;

beforeEach(() => {
  calls = [];
  server.events.on('request:start', recordCall);
  beSignedIn();
});

afterEach(() => {
  server.events.removeListener('request:start', recordCall);
  window.history.replaceState(null, '', '/');
  vi.unstubAllGlobals();
});

describe('the next navigation after the session ended (6a, TASK-1339, TASK-1335)', () => {
  it('"Tổng quan" on the overview itself (H01)', async () => {
    const { router } = await openHome();

    endSession();
    await clickMenu('Tổng quan');

    await expectLogin(ENDED);
    expect(router.state.location.search).not.toContain('mindra.vn');
  });

  it('"Tổng quan" from another page, whose data is still in the cache (H02)', async () => {
    const { go, settle } = await openHome();
    await go('/catalogs');
    expect(await screen.findByRole('heading', { level: 1, name: 'Danh mục' })).toBeInTheDocument();
    await settle();

    endSession();
    await clickMenu('Tổng quan');

    await expectLogin(ENDED);
  });

  it('an address without a page (H03)', async () => {
    const { go } = await openHome();

    endSession();
    await go('/no-such-page');

    await expectLogin(ENDED);
    expect(screen.queryByText('Không tìm thấy trang')).not.toBeInTheDocument();
  });

  it('"Danh mục", which asks for nothing (H19)', async () => {
    await openHome();

    endSession();
    await clickMenu('Danh mục');

    await expectLogin(ENDED);
  });

  it.each([
    ['Back', -1, -1],
    ['Forward', 1, 0],
  ])('%s (H05, H06)', async (_way, step, first) => {
    const { go, settle } = await openHome();
    await go('/system/users');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Người dùng' }),
    ).toBeInTheDocument();
    if (first === 0) await go(-1);
    await settle();

    endSession();
    await go(step);

    await expectLogin(ENDED);
  });

  it('a page that reads several things at once: one way out, one sentence (R13)', async () => {
    const { router, queryClient, go, settle } = await openHome();
    await go('/system/users');
    await screen.findByRole('heading', { level: 1, name: 'Người dùng' });
    await settle();
    const visited: string[] = [];
    router.subscribe(({ location, navigation }) => {
      if (navigation.state === 'idle') visited.push(location.key);
    });

    endSession();
    await act(async () => queryClient.invalidateQueries());

    await expectLogin(ENDED);
    expect(new Set(visited).size).toBe(1);
  });
});

describe('the roles of the user changed (6a, TASK-1338)', () => {
  it('says so, and lets the user back in with what the roles now open (H07, H10)', async () => {
    const { router, go } = await openHome();
    endSession(SessionEndedByRoleChange);
    await clickMenu('Danh mục');
    await expectLogin(ROLE_CHANGED);

    // The new role opens no catalogue: the menu follows at once.
    acceptLogin({ ...signedInUser, permissions: [VIEW_USERS] });
    await logIn(signedInUser.email);
    // Back to the page asked for, which that role closes: the home page says so (US-16).
    expect(await screen.findByRole('dialog')).toHaveTextContent('Bạn không có quyền làm việc này');
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    await userEvent.click(screen.getByRole('button', { name: 'Đóng' }));
    const menu = await screen.findByRole('navigation', { name: 'Menu chính' });
    expect(within(menu).queryByRole('link', { name: 'Danh mục' })).not.toBeInTheDocument();

    await go(-1);
    await screen.findByRole('navigation', { name: 'Menu chính' });
    expect(screen.queryByText(ROLE_CHANGED)).not.toBeInTheDocument();
    expect(screen.queryByText(ENDED)).not.toBeInTheDocument();
  });

  it('says so after a reload too, with no email to fill in (E20)', async () => {
    endSession(SessionEndedByRoleChange);
    renderApp('/system/users');

    await expectLogin(ROLE_CHANGED, '');
  });
});

describe('Back after logging out (6a)', () => {
  it('leads to the login page with the sentence, and shows nothing of before (H11, E12)', async () => {
    const { go, settle } = await openHome();
    await go('/system/users');
    await screen.findByRole('heading', { level: 1, name: 'Người dùng' });
    await settle();
    acceptLogout();
    await logOut();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveValue('');

    await go(-1);

    await expectLogin(ENDED);
  });

  it('says the same on Back after a change of password, which ended the session too (E50)', async () => {
    const { go } = await openHome();
    await go('/change-password');
    server.use(
      http.post('*/api/auth/change-password', () => {
        endSession(EApiErrorCode.Unauthenticated);
        return new HttpResponse(null, { status: 204 });
      }),
    );
    await userEvent.type(await screen.findByLabelText('Mật khẩu hiện tại'), 'old-password1');
    await userEvent.type(screen.getByLabelText('Mật khẩu mới'), 'new-password1');
    await userEvent.type(screen.getByLabelText('Nhập lại mật khẩu mới'), 'new-password1');
    const dialog = screen.getByRole('dialog', { name: 'Đổi mật khẩu' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));
    expect(
      await screen.findByText('Đã đổi mật khẩu. Hãy đăng nhập lại bằng mật khẩu mới'),
    ).toBeInTheDocument();
    expect(screen.queryByText(ENDED)).not.toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveValue('');

    await go(-1);

    await expectLogin(ENDED);
  });

  it('asks about the session before the change of a temporary password opens (E64)', async () => {
    beSignedIn({ ...signedInUser, mustChangePassword: true });
    const { go, settle } = renderApp('/change-password');
    expect(await screen.findByLabelText('Mật khẩu hiện tại')).toBeInTheDocument();
    await settle();
    expect(checkCount()).toBe(1);

    endSession(SessionEndedByRoleChange);
    await go('/change-password');

    await expectLogin(ROLE_CHANGED);
  });

  it('names the one who logged out last (E13)', async () => {
    const { go } = await openHome();
    await go('/catalogs');
    acceptLogout();
    await logOut();
    acceptLogin(otherUser);
    await logIn(otherUser.email);
    await logOut(`Tài khoản ${otherUser.name}`);

    await go(-1);

    await expectLogin(ENDED, otherUser.email);
  });
});

describe('a session that stands', () => {
  it('asks once for each page opened (H12)', async () => {
    const { go, settle } = await openHome();
    expect(checkCount()).toBe(1);

    const openAndCount = async (to: string | number): Promise<number> => {
      calls = [];
      await go(to);
      await settle();
      return checkCount();
    };
    expect(await openAndCount('/catalogs')).toBe(1);
    expect(await openAndCount('/system')).toBe(1);
    expect(await openAndCount('/system/users')).toBe(1);
    expect(await openAndCount(-1)).toBe(1);
    expect(await openAndCount(1)).toBe(1);
    expect(screen.getByRole('heading', { level: 1, name: 'Người dùng' })).toBeInTheDocument();
  });

  it('keeps the list and the box in use while its filters change, asking once (E05)', async () => {
    const { settle } = renderApp('/system/users');
    const box = await screen.findByRole('searchbox');
    await settle();
    expect(checkCount()).toBe(1);

    await userEvent.type(box, 'nguyen');
    await waitFor(() => expect(window.location.search).toContain('nguyen'));
    await waitFor(() => expect(checkCount()).toBe(2));
    await settle();

    expect(box).toBeInTheDocument();
    expect(box).toHaveFocus();
    expect(box).toHaveValue('nguyen');
    expect(checkCount()).toBe(2);
  });

  it('leaves the company of the tab alone, whatever another tab chose (E26)', async () => {
    const { go, settle } = await openHome();
    beSignedIn({ ...signedInUser, activeCompany: mindraFixture });

    await go('/catalogs');
    await settle();

    expect(screen.getByRole('banner')).toHaveTextContent(hoanLongFixture.name);
    expect(calls.filter((call) => call === 'GET /auth/me')).toHaveLength(1);
  });

  it('takes a user on a temporary password to change it, asking twice at most (E09)', async () => {
    beSignedIn({ ...signedInUser, mustChangePassword: true });
    const { router, settle } = renderApp('/');

    expect(await screen.findByLabelText('Mật khẩu hiện tại')).toBeInTheDocument();
    await settle();

    expect(router.state.location.pathname).toBe('/change-password');
    expect(checkCount()).toBeLessThanOrEqual(2);
  });
});

describe('leaving a form with changes not saved (19 g)', () => {
  const editMatrix = async () => {
    server.use(http.get('*/api/backend/roles', () => HttpResponse.json(roleMatrixPageFixture)));
    const app = renderApp('/system/roles');
    const [box] = await screen.findAllByRole('checkbox', { checked: false });
    if (!box) throw new Error('The matrix has no cell to switch on');
    await userEvent.click(box);
    await app.settle();
    calls = [];
    await clickMenu('Tổng quan');
    return { ...app, box, dialog: await screen.findByRole('dialog') };
  };

  it('asks the user first, and the server nothing, when they stay (E27)', async () => {
    const { box, dialog, router } = await editMatrix();

    await userEvent.click(within(dialog).getByRole('button', { name: 'Ở lại' }));

    expect(router.state.location.pathname).toBe('/system/roles');
    expect(box).toBeChecked();
    expect(checkCount()).toBe(0);
  });

  it('asks the server once when they leave (E28)', async () => {
    const { dialog, settle } = await editMatrix();

    await userEvent.click(within(dialog).getByRole('button', { name: /^Rời/ }));

    expect(await screen.findByRole('heading', { name: 'Finny' })).toBeInTheDocument();
    await settle();
    expect(checkCount()).toBe(1);
  });

  it('leads to the login page when the session has ended meanwhile (E29)', async () => {
    const { dialog } = await editMatrix();

    endSession();
    await userEvent.click(within(dialog).getByRole('button', { name: /^Rời/ }));

    await expectLogin(ENDED);
  });
});

describe('a page the browser brings back from its memory', () => {
  const move = (type: 'pagehide' | 'pageshow'): void => {
    fireEvent(window, Object.assign(new Event(type), { persisted: true }));
  };

  it('stays hidden behind MSG-CHUNG-35 until the server is reached (E44)', async () => {
    const { settle } = renderApp('/system/users');
    const title = await screen.findByRole('heading', { level: 1, name: 'Người dùng' });
    await settle();
    move('pagehide');
    server.use(http.get('*/api/backend/auth/session', () => HttpResponse.error()));
    move('pageshow');

    expect(await screen.findByText(CONNECTION_LOST)).toBeInTheDocument();
    expect(title).not.toBeVisible();

    endSession(EApiErrorCode.Unauthenticated);
    await userEvent.click(screen.getByRole('button', { name: 'Tải lại' }));

    await expectLogin(ENDED);
  });

  it('stays hidden behind the common failure otherwise, and shows after "Thử lại" (R17)', async () => {
    renderApp('/system/users');
    const title = await screen.findByRole('heading', { level: 1, name: 'Người dùng' });
    move('pagehide');
    server.use(
      http.get('*/api/backend/auth/session', () => HttpResponse.json({}, { status: 500 })),
    );
    move('pageshow');

    expect(await screen.findByText('Đã có lỗi xảy ra')).toBeInTheDocument();
    expect(title).not.toBeVisible();

    server.use(
      http.get('*/api/backend/auth/session', () => new HttpResponse(null, { status: 204 })),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }));

    await waitFor(() => expect(title).toBeVisible());
    expect(screen.queryByText('Đã có lỗi xảy ra')).not.toBeInTheDocument();
  });
});

describe('someone who resigned, on a session opened before (5c)', () => {
  const RESIGNED = /^Bạn đã nghỉ việc ở mọi pháp nhân/;
  let reports: IScreenCheckInput[];

  const resign = (): void => {
    server.use(
      http.all('*/api/backend/*', ({ request }) => {
        const { pathname } = new URL(request.url);
        if (/\/(auth\/me|me\/profile|access\/screen-checks)$/.test(pathname)) return undefined;
        return HttpResponse.json({ code: ResignedProfileOnly }, { status: 403 });
      }),
      http.get('*/api/backend/auth/me', () =>
        HttpResponse.json({ ...signedInUser, activeCompany: null, hasResigned: true }),
      ),
      http.post('*/api/backend/access/screen-checks', async ({ request }) => {
        reports.push((await request.json()) as IScreenCheckInput);
        return HttpResponse.json({ code: EApiErrorCode.PermissionDenied }, { status: 403 });
      }),
    );
    calls = [];
  };
  const expectProfile = async (): Promise<void> => {
    expect(await screen.findByRole('heading', { name: 'Hồ sơ của tôi' })).toBeInTheDocument();
    expect(await screen.findAllByText(RESIGNED)).toHaveLength(1);
  };

  beforeEach(() => {
    reports = [];
  });

  it('is taken to the profile from a page without a cell, with nothing to log (H18)', async () => {
    const { settle, go } = await openHome();
    await go('/system/users');
    await screen.findByRole('heading', { level: 1, name: 'Người dùng' });
    await settle();

    resign();
    await clickMenu('Tổng quan');

    await expectProfile();
    await settle();
    expect(reports).toEqual([]);
    // The profile reads the payroll account requests of their own record too (TASK-1353).
    expect(new Set(calls)).toEqual(new Set([CHECK, 'GET /me/profile', 'GET /me/payroll-requests']));
  });

  it('has the page asked for logged once, and read never (E39)', async () => {
    const { go, settle } = await openHome();

    resign();
    await go('/system/users');

    await expectProfile();
    await settle();
    expect(reports).toEqual([
      { module: EAuditModule.Fin01, action: EPermissionAction.View, path: '/system/users' },
    ]);
    expect(calls).not.toContain('GET /users');
  });

  it('stays on the profile, asking once for each navigation (E40)', async () => {
    const { router, go, settle } = await openHome();
    resign();
    await go('/catalogs');
    await expectProfile();
    await settle();
    reports = [];
    calls = [];

    const openAndStay = async (to: string): Promise<void> => {
      await go(to);
      await expectProfile();
      await settle();
      expect(router.state.location.pathname).toBe('/profile');
    };
    await openAndStay('/profile');
    await openAndStay('/');
    await openAndStay('/no-such-page');
    await openAndStay('/');
    await openAndStay('/profile');

    expect(checkCount()).toBeLessThanOrEqual(5);
    expect(reports).toEqual([]);
  });

  it('goes to the login page once that session is ended (E41)', async () => {
    const { go, settle } = await openHome();
    resign();
    await go('/catalogs');
    await expectProfile();
    await settle();

    endSession();
    await go(-1);

    await expectLogin(ENDED);
  });
});

describe('every page after login (H17)', () => {
  /** The addresses under a route, parameters filled in, each with the routes that lead to it. */
  const listPages = (
    entries: RouteObject[],
    parent = '',
    above: RouteObject[] = [],
  ): { address: string; line: RouteObject[] }[] =>
    entries.flatMap((entry) => {
      const { path = '', index, children } = entry;
      const own = path.startsWith('/') ? path : `${parent}/${path}`.replace(/\/$/, '');
      const line = [...above, entry];
      if (children) return listPages(children, path ? own : parent, line);
      const address = (index ? parent : own).replace(/:\w+/g, 'x-1').replace('*', 'no-such-page');
      return [{ address: address || '/', line }];
    });
  const pages = listPages(routes).filter(({ address }) => address !== '/login');
  const isGate = ({ element }: RouteObject): boolean =>
    typeof element === 'object' &&
    element !== null &&
    'type' in element &&
    element.type === SessionGate;

  it('has every one of them under the gate', () => {
    const outside = pages.filter(({ line }) => !line.some(isGate)).map(({ address }) => address);

    expect(pages.length).toBeGreaterThan(50);
    expect(outside).toEqual([]);
  });

  it.each(pages.map(({ address }) => address))(
    'leads from %s to the login page once the session ended, reading nothing for it',
    async (address) => {
      // From a page none of the others is under.
      const { go, settle } = renderApp(address === '/profile' ? '/' : '/profile');
      await screen.findByRole('navigation', { name: 'Menu chính' });
      await settle();
      endSession();
      calls = [];

      await go(address);

      await expectLogin(ENDED);
      expect(new Set(calls)).toEqual(new Set([CHECK]));
      cleanup();
    },
  );
});
