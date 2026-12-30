import { isValidElement, StrictMode } from 'react';

import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EPermissionAction,
  SESSION_USER_HEADER,
} from '@finny/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { z } from 'zod';

import { RequireAuth, SessionGate } from '@/features/auth';
import { I18nProvider } from '@/i18n';
import { apiClient } from '@/lib';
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

const { InvalidRefreshToken, ResignedProfileOnly, SessionEndedByRoleChange, SessionUserChanged } =
  EApiErrorCode;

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

    await userEvent.click(within(dialog).getByRole('button', { name: 'Vẫn rời đi' }));

    expect(await screen.findByRole('heading', { name: 'Finny' })).toBeInTheDocument();
    await settle();
    expect(checkCount()).toBe(1);
  });

  it('leads to the login page when the session has ended meanwhile (E29)', async () => {
    const { dialog } = await editMatrix();

    endSession();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Vẫn rời đi' }));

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

describe('a tab still open for a user after someone else logged in, in another tab (US-17)', () => {
  /** Whose session the cookies hold; `null` for none. The tabs of a browser share them. */
  let cookieUser: string | null;
  /** Every request of the tab, those to the server of this app included. */
  let sent: string[];
  const recordSent = ({ request }: { request: Request }): void => {
    sent.push(`${request.method} ${new URL(request.url).pathname}`);
  };
  const LOGOUT = 'POST /api/auth/logout';

  const readMark = (request: Request): string | null => request.headers.get(SESSION_USER_HEADER);
  const refuse = (): Response => HttpResponse.json({ code: SessionUserChanged }, { status: 409 });

  /** What the server of this app does before anything else; tested on its own in `server/`. */
  const compareUsers = (): void =>
    server.use(
      http.post('*/api/auth/logout', () => {
        cookieUser = null;
        return new HttpResponse(null, { status: 204 });
      }),
      http.all(/\/api\/(backend\/.*|auth\/(refresh|change-password))$/, ({ request }) => {
        const mark = readMark(request);
        return mark && cookieUser && mark !== cookieUser ? refuse() : undefined;
      }),
    );
  const beInBrowser = (user = signedInUser): void => {
    cookieUser = user.id;
    beSignedIn(user);
    compareUsers();
  };
  /** Someone logs in, in another tab. */
  const changeUser = (user = otherUser): void => {
    cookieUser = user.id;
    sent = [];
    calls = [];
  };

  const findCover = async (): Promise<HTMLElement> => {
    expect(await screen.findByRole('button', { name: 'Đăng xuất' })).toBeInTheDocument();
    return screen.getByRole('status');
  };
  /** The whole frame is gone, with the name, the menu and the data of the user before. */
  const expectCover = async (): Promise<void> => {
    expect(await findCover()).toHaveTextContent(ENDED);
    expect(screen.getByRole('button', { name: 'Đăng nhập' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
    expect(screen.queryByRole('banner')).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Mật khẩu')).not.toBeInTheDocument();
    expect(document.body).not.toHaveTextContent(signedInUser.name);
    expect(document.body).not.toHaveTextContent(signedInUser.email);
  };
  /** The tab comes to the front: what is on screen is read again. */
  const bringToFront = async (): Promise<void> =>
    act(async () => {
      fireEvent(window, new Event('visibilitychange'));
    });
  const expectNothingSent = async (settle: () => Promise<void>): Promise<void> => {
    await settle();
    expect(sent).toEqual([]);
  };
  const openCovered = async () => {
    const app = await openHome();
    changeUser();
    await clickMenu('Danh mục');
    await expectCover();
    await app.settle();
    sent = [];
    return app;
  };

  beforeEach(() => {
    sent = [];
    server.events.on('request:start', recordSent);
    beInBrowser();
  });

  afterEach(() => {
    server.events.removeListener('request:start', recordSent);
  });

  it('sends the user it is open for from the first request after the login', async () => {
    cookieUser = null;
    endSession(EApiErrorCode.Unauthenticated);
    renderApp('/login');
    acceptLogin(otherUser);
    const marks: (string | null)[] = [];
    const recordMark = ({ request }: { request: Request }): void => {
      if (request.url.includes('/api/backend/')) marks.push(readMark(request));
    };
    await screen.findByLabelText('Email');
    server.events.on('request:start', recordMark);
    try {
      await logIn(otherUser.email);
      expect(await screen.findByRole('heading', { name: 'Finny' })).toBeInTheDocument();
      await waitFor(() => expect(marks.length).toBeGreaterThan(0));
      expect(new Set(marks)).toEqual(new Set([otherUser.id]));
    } finally {
      server.events.removeListener('request:start', recordMark);
    }
  });

  it('is covered on the next navigation, and the page asked for is never read (H02)', async () => {
    const { settle } = await openHome();

    changeUser();
    await clickMenu('Danh mục');

    await expectCover();
    expect(screen.queryByRole('heading', { name: 'Danh mục' })).not.toBeInTheDocument();
    expect(new Set(calls)).toEqual(new Set([CHECK]));
    sent = [];
    await expectNothingSent(settle);
  });

  it('is covered by a read in the background, where it is (H03)', async () => {
    const { router, go, settle } = await openHome();
    await go('/system/users');
    await screen.findByRole('heading', { level: 1, name: 'Người dùng' });
    await settle();

    changeUser();
    await bringToFront();

    await expectCover();
    expect(router.state.location.pathname).toBe('/system/users');
    expect(document.title).not.toContain('Người dùng');
    sent = [];
    await bringToFront();
    await expectNothingSent(settle);
  });

  it('is covered by a write that is refused (H01)', async () => {
    const saved = vi.fn();
    const { settle } = renderApp('/profile');
    server.use(
      http.patch('*/api/backend/me/profile', () => {
        saved();
        return HttpResponse.json({});
      }),
    );
    compareUsers();
    const box = await screen.findByLabelText('Số điện thoại');
    await settle();
    await userEvent.clear(box);
    await userEvent.type(box, '0900000017');

    changeUser();
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    await expectCover();
    expect(sent).toEqual(['PATCH /api/backend/me/profile']);
    expect(saved).not.toHaveBeenCalled();
  });

  it('is covered once by several refusals together, with nothing else said (E07)', async () => {
    const { router, go, settle } = await openHome();
    await go('/system/users');
    await screen.findByRole('heading', { level: 1, name: 'Người dùng' });
    await settle();
    const visited = vi.fn();
    router.subscribe(visited);

    changeUser();
    await act(async () =>
      Promise.all([
        bringToFront(),
        apiClient('/users', z.unknown(), { method: 'POST', body: '{}' }).catch(() => undefined),
      ]),
    );

    await expectCover();
    expect(sent.length).toBeGreaterThan(2);
    expect(visited).not.toHaveBeenCalled();
    sent = [];
    await expectNothingSent(settle);
  });

  it('logs out whoever the browser holds the session of (H04, E22)', async () => {
    const { router } = await openCovered();

    await userEvent.click(screen.getByRole('button', { name: 'Đăng xuất' }));

    expect(await screen.findByLabelText('Mật khẩu')).toHaveValue('');
    expect(sent).toEqual([LOGOUT]);
    expect(cookieUser).toBeNull();
    expect(router.state.location.pathname + router.state.location.search).toBe('/login');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('opens the login page all the same when the logout gets no answer (R05)', async () => {
    await openCovered();
    server.use(http.post('*/api/auth/logout', () => HttpResponse.json({}, { status: 504 })));

    await userEvent.click(screen.getByRole('button', { name: 'Đăng xuất' }));

    expect(await screen.findByLabelText('Mật khẩu')).toBeInTheDocument();
  });

  it('still knows the user when the session itself was being read again (H05)', async () => {
    beInBrowser();
    const { queryClient, settle } = await openHome();
    changeUser();

    await act(async () => queryClient.invalidateQueries({ queryKey: ['auth', 'session'] }));
    await expectCover();
    await settle();
    sent = [];
    // The tab is brought to the front again.
    fireEvent(document, new Event('visibilitychange', { bubbles: true }));
    await settle();
    expect(sent).toEqual([]);
    await userEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }));

    await expectLogin(ENDED);
  });

  it('leads to the login page and back, leaving the other session alone (H05, H06)', async () => {
    const { router, settle } = await openCovered();

    await userEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }));
    await expectLogin(ENDED);
    expect(sent).toEqual([]);
    expect(cookieUser).toBe(otherUser.id);

    server.use(
      http.post('*/api/auth/login', () => {
        cookieUser = signedInUser.id;
        return HttpResponse.json({ user: signedInUser, notice: null });
      }),
    );
    await logIn(signedInUser.email);

    expect(await screen.findByRole('heading', { name: 'Danh mục', level: 1 })).toBeInTheDocument();
    await settle();
    expect(router.state.location.pathname).toBe('/catalogs');
    expect(screen.getByRole('button', { name: ACCOUNT })).toBeInTheDocument();
  });

  it('stays covered on Back and Forward, asking nothing (E04)', async () => {
    const { go, settle } = await openCovered();

    await go(-1);
    await expectCover();
    await go(1);
    await expectCover();

    await expectNothingSent(settle);
  });

  it('stays covered when the cookies are of the first user again (E18)', async () => {
    const { go, settle } = await openCovered();

    changeUser(signedInUser);
    await go('/');

    await expectCover();
    await expectNothingSent(settle);
  });

  it('stays covered when a request sent before is told that the session ended', async () => {
    const { router } = await openCovered();
    endSession();

    await act(async () => apiClient('/late', z.unknown()).catch(() => undefined));

    await expectCover();
    expect(router.state.location.pathname).toBe('/catalogs');
  });

  it('drops a dialog and input not saved, and logs out without a question (E08)', async () => {
    server.use(http.get('*/api/backend/roles', () => HttpResponse.json(roleMatrixPageFixture)));
    compareUsers();
    const { settle } = renderApp('/system/roles');
    const [box] = await screen.findAllByRole('checkbox', { checked: false });
    if (!box) throw new Error('The matrix has no cell to switch on');
    await userEvent.click(box);
    await settle();
    await clickMenu('Tổng quan');
    expect(await screen.findByRole('dialog')).toBeInTheDocument();

    changeUser();
    await bringToFront();
    await expectCover();
    await userEvent.click(screen.getByRole('button', { name: 'Đăng xuất' }));

    expect(await screen.findByLabelText('Mật khẩu')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('never shows a page again that the browser brings back from its memory (E03)', async () => {
    const { settle } = renderApp('/system/users');
    const title = await screen.findByRole('heading', { level: 1, name: 'Người dùng' });
    await settle();
    fireEvent(window, Object.assign(new Event('pagehide'), { persisted: true }));
    changeUser();
    fireEvent(window, Object.assign(new Event('pageshow'), { persisted: true }));

    expect(title).not.toBeVisible();
    await expectCover();
    expect(title).not.toBeInTheDocument();
  });

  it.each([
    ['someone who resigned (E10)', { activeCompany: null, hasResigned: true }],
    ['someone without a role', { activeCompany: null }],
  ])('covers the profile of %s', async (_who, state) => {
    beInBrowser({ ...signedInUser, ...state });
    const { go, settle } = renderApp('/profile');
    expect(await screen.findByRole('heading', { name: 'Hồ sơ của tôi' })).toBeInTheDocument();
    await settle();

    changeUser();
    await go('/profile');

    await expectCover();
    await userEvent.click(screen.getByRole('button', { name: 'Đăng xuất' }));
    expect(await screen.findByLabelText('Mật khẩu')).toBeInTheDocument();
  });

  it('covers the change of a temporary password that is refused (E20)', async () => {
    beInBrowser({ ...signedInUser, mustChangePassword: true });
    const { settle } = renderApp('/change-password');
    await userEvent.type(await screen.findByLabelText('Mật khẩu hiện tại'), 'old-password1');
    await userEvent.type(screen.getByLabelText('Mật khẩu mới'), 'new-password1');
    await userEvent.type(screen.getByLabelText('Nhập lại mật khẩu mới'), 'new-password1');
    await settle();

    changeUser();
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    await expectCover();
    expect(sent).toEqual(['POST /api/auth/change-password']);
  });

  it('is not covered when the same user logged in again (H07)', async () => {
    const { settle } = await openHome();

    changeUser(signedInUser);
    await clickMenu('Danh mục');

    expect(await screen.findByRole('heading', { level: 1, name: 'Danh mục' })).toBeInTheDocument();
    await settle();
    expect(screen.getByRole('button', { name: ACCOUNT })).toBeInTheDocument();
  });

  it('is not covered when the company changed in another tab (H08, E17)', async () => {
    const code = EApiErrorCode.WorkingCompanyChanged;
    renderApp('/profile');
    const box = await screen.findByLabelText('Số điện thoại');
    server.use(
      http.patch('*/api/backend/me/profile', () => HttpResponse.json({ code }, { status: 409 })),
    );
    await userEvent.clear(box);
    await userEvent.type(box, '0900000017');

    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    await waitFor(() => expect(sent).toContain('PATCH /api/backend/me/profile'));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(box).toHaveValue('0900000017');
  });

  it.each([500, 504])('is not covered by a failure of the backend: %i (R03)', async (status) => {
    const { go, settle } = await openHome();
    server.use(http.get('*/api/backend/auth/session', () => HttpResponse.json({}, { status })));

    await go('/catalogs');

    expect(await screen.findByRole('heading', { level: 1, name: 'Danh mục' })).toBeInTheDocument();
    await settle();
    expect(screen.getByRole('button', { name: ACCOUNT })).toBeInTheDocument();
  });

  it('goes to the login page when the browser holds no session any more (6a)', async () => {
    const { go } = await openHome();
    cookieUser = null;
    endSession(EApiErrorCode.Unauthenticated);

    await go('/catalogs');

    await expectLogin(ENDED);
  });

  it('opens under the name of the one signed in after a reload (H10)', async () => {
    changeUser();
    beInBrowser(otherUser);
    await openHome();

    expect(screen.getByRole('button', { name: `Tài khoản ${otherUser.name}` })).toBeInTheDocument();
    expect(screen.queryByText(signedInUser.name)).not.toBeInTheDocument();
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
  const isOf =
    (component: unknown) =>
    ({ element }: RouteObject): boolean =>
      isValidElement(element) && element.type === component;

  // The guard is what covers the page once someone else has logged in (US-17).
  it.each([
    ['the gate', SessionGate],
    ['the guard', RequireAuth],
  ])('has every one of them under %s', (_what, component) => {
    const outside = pages.filter(({ line }) => !line.some(isOf(component)));

    expect(pages.length).toBeGreaterThan(50);
    expect(outside.map(({ address }) => address)).toEqual([]);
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

describe('the cells of the user changed in the matrix (FIN-01 QT-33 d, TC-08 H70, TASK-1516)', () => {
  const VIEW_PARTNERS = composePermissionCode(EAuditModule.Fin03, EPermissionAction.View);
  const PARTNERS = 'Danh bạ đối tác';
  const holder = { ...sessionUserFixture, permissions: [VIEW_PARTNERS] };

  /** What `GET /auth/access` says from now on; `null` for a backend without the route. */
  const answerAccess = (
    permissions: string[] | null,
    activeCompanyId: string | null = holder.activeCompany?.id ?? null,
  ) => {
    const asked = vi.fn();
    server.use(
      http.get('*/api/backend/auth/access', () => {
        asked();
        if (!permissions) return HttpResponse.json({}, { status: 404 });
        return HttpResponse.json({
          activeCompanyId,
          permissions,
          rootPermissions: permissions,
          isAdministrator: false,
          isActiveDirector: false,
        });
      }),
    );
    return asked;
  };
  const menuLinks = (): (string | null)[] =>
    within(screen.getByRole('navigation', { name: 'Menu chính' }))
      .getAllByRole('link')
      .map(({ textContent }) => textContent);

  it('drops an entry of the menu at the next click, the session still open', async () => {
    beSignedIn(holder);
    answerAccess(holder.permissions);
    const app = await openHome();
    await clickMenu('Danh mục');
    expect(await screen.findByRole('link', { name: new RegExp(PARTNERS) })).toBeInTheDocument();

    const asked = answerAccess([]);
    await clickMenu('Tổng quan');

    await waitFor(() => expect(menuLinks()).not.toContain('Danh mục'));
    expect(asked).toHaveBeenCalledOnce();
    expect(app.router.state.location.pathname).toBe('/');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: ACCOUNT })).toBeInTheDocument();
  });

  it('drops it as well when the page already open is clicked again', async () => {
    beSignedIn(holder);
    answerAccess(holder.permissions);
    await openHome();
    expect(menuLinks()).toContain('Danh mục');

    answerAccess([]);
    await clickMenu('Tổng quan');
    await waitFor(() => expect(menuLinks()).not.toContain('Danh mục'));
  });

  it('shows an entry given since', async () => {
    beSignedIn({ ...holder, permissions: [] });
    answerAccess([]);
    await openHome();
    expect(menuLinks()).not.toContain('Danh mục');

    answerAccess(holder.permissions);
    await clickMenu('Tổng quan');
    await waitFor(() => expect(menuLinks()).toContain('Danh mục'));
  });

  it('takes nothing over under a dialog being filled in; the next page asked for does (E128)', async () => {
    const CREATE = composePermissionCode(EAuditModule.Fin01, EPermissionAction.Create);
    const administrator = { ...holder, permissions: [VIEW_USERS, CREATE] };
    beSignedIn(administrator);
    answerAccess(administrator.permissions);
    const app = renderApp('/system/users');
    await userEvent.click(await screen.findByRole('button', { name: 'Thêm người dùng' }));
    const box = within(await screen.findByRole('dialog')).getByLabelText('Họ và tên');
    await userEvent.type(box, 'Lê Minh');

    const asked = answerAccess([]);
    await app.go('/system/users?search=a');
    await waitFor(() => expect(asked).toHaveBeenCalled());
    await app.settle();

    expect(box).toBeInTheDocument();
    expect(box).toHaveValue('Lê Minh');
    expect(app.router.state.location.pathname).toBe('/system/users');
  });

  it('leads home from a page just closed, reads nothing of it and reports it once (E125)', async () => {
    beSignedIn(holder);
    answerAccess(holder.permissions);
    const app = await openHome();
    answerAccess([]);
    const read = vi.fn();
    const reported = vi.fn();
    server.use(
      http.get('*/api/backend/partners', () => {
        read();
        return HttpResponse.json([]);
      }),
      http.post('*/api/backend/access/screen-checks', () => {
        reported();
        return new HttpResponse(null, { status: 204 });
      }),
    );

    await app.go('/catalogs/partners');

    expect(await screen.findByRole('dialog')).toHaveTextContent(
      'Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên',
    );
    await waitFor(() => expect(app.router.state.location.pathname).toBe('/'));
    await app.settle();
    expect(read).not.toHaveBeenCalled();
    expect(reported).toHaveBeenCalledOnce();
  });

  it.each([
    ['another tab moved the session to another company (E126)', [] as string[], mindraFixture.id],
    ['the backend does not say what the session may do (E127)', null, undefined],
  ])('keeps the menu when %s', async (_why, permissions, companyId) => {
    beSignedIn(holder);
    const asked = answerAccess(permissions, companyId);
    const app = await openHome();
    await clickMenu('Danh mục');
    await clickMenu('Tổng quan');
    await app.settle();
    expect(asked).toHaveBeenCalled();
    expect(menuLinks()).toContain('Danh mục');
  });
});
