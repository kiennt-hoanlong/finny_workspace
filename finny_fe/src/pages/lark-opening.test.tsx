import { EApiErrorCode, ELarkLoginHint, ELarkOpenOutcome } from '@finny/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { I18nProvider } from '@/i18n';
import {
  mindraFixture,
  server,
  sessionUserFixture,
  stubNavigationType,
  stubViewportWidth,
} from '@/test-utils';

import { routes } from '../router';

const lark = vi.hoisted(() => ({
  isInsideLark: vi.fn(() => true),
  requestLarkCode: vi.fn(async (): Promise<string | null> => 'code-1'),
}));
vi.mock('@/features/auth/lark-client', () => lark);

const user = { ...sessionUserFixture, activeCompany: mindraFixture };
const HOME = 'Finny';
const NOT_LINKED =
  'Đăng nhập xong, hãy vào menu tài khoản › Liên kết tài khoản Lark để nhận tin của Finny trên Lark';
const UNCONFIRMED =
  'Đăng nhập xong, hãy vào menu tài khoản › Liên kết tài khoản Lark để xác nhận tài khoản Lark của bạn';
const SESSION_ENDED = 'Phiên đăng nhập đã kết thúc. Hãy đăng nhập lại';

/** What the page sent to the server when it opened, oldest first. */
const openings: unknown[] = [];

/** A guest until `signIn` is called: the server then knows the session. */
const startServer = (
  answer: () => Response | Promise<Response>,
  { isSignedIn = false, appId = 'cli_app' }: { isSignedIn?: boolean; appId?: string | null } = {},
) => {
  let signedIn = isSignedIn;
  openings.length = 0;
  server.use(
    http.get('*/api/backend/auth/me', () =>
      signedIn ? HttpResponse.json(user) : new HttpResponse(null, { status: 401 }),
    ),
    http.post('*/api/auth/refresh', () => new HttpResponse(null, { status: 401 })),
    http.get('*/api/backend/auth/companies', () => HttpResponse.json([mindraFixture])),
    http.get('*/api/backend/auth/lark/app', () => HttpResponse.json({ appId })),
    http.post('*/api/auth/lark/open', async ({ request }) => {
      openings.push(await request.json());
      return answer();
    }),
  );
  return {
    signIn: (): void => {
      signedIn = true;
    },
    signOut: (): void => {
      signedIn = false;
    },
  };
};

const renderApp = (route: string) => {
  stubViewportWidth(1440);
  const router = createMemoryRouter(routes, { initialEntries: [route] });
  render(
    <QueryClientProvider
      client={
        new QueryClient({
          defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
        })
      }
    >
      <I18nProvider locale="vi">
        <RouterProvider router={router} />
      </I18nProvider>
    </QueryClientProvider>,
  );
  return router;
};

/**
 * The home page, once Lark, the server and the page it leads to have all answered: several
 * requests in a row, which a busy machine does not finish in the default second.
 */
const findHome = async (): Promise<HTMLElement> =>
  screen.findByRole('heading', { level: 1, name: HOME }, { timeout: 5000 });

/** The tab was opened in Lark before, and its page is loaded again. */
const stubReload = (): void => {
  window.sessionStorage.setItem('finny.lark-visit', '1');
  stubNavigationType('reload');
};

const passwordNeeded = (hint: ELarkLoginHint, ticket: string | null = null) =>
  HttpResponse.json({ outcome: ELarkOpenOutcome.PasswordNeeded, hint, ticket });

describe('Finny opened inside Lark (FIN-04 UC-04)', () => {
  beforeEach(() => {
    lark.isInsideLark.mockReturnValue(true);
    lark.requestLarkCode.mockResolvedValue('code-1');
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    window.sessionStorage.clear();
  });

  it('asks Lark nothing in a browser: the login page is the one of a browser', async () => {
    lark.isInsideLark.mockReturnValue(false);
    startServer(() => passwordNeeded(ELarkLoginHint.NotLinked));
    renderApp('/login');

    expect(await screen.findByRole('button', { name: 'Đăng nhập' })).toBeInTheDocument();
    expect(openings).toEqual([]);
    expect(lark.requestLarkCode).not.toHaveBeenCalled();
    expect(screen.queryByText(NOT_LINKED)).not.toBeInTheDocument();
  });

  it('signs in without a password someone Lark vouches for, and opens the home page', async () => {
    const backend = startServer(() => {
      backend.signIn();
      return HttpResponse.json({ outcome: ELarkOpenOutcome.SignedIn, user, notice: null });
    });
    const router = renderApp('/');

    expect(await findHome()).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
    expect(openings).toEqual([{ code: 'code-1' }]);
    expect(lark.requestLarkCode).toHaveBeenCalledWith('cli_app');
    expect(screen.queryByLabelText('Mật khẩu')).not.toBeInTheDocument();
  });

  it('leads someone signed in by Lark to the page they asked for', async () => {
    const backend = startServer(() => {
      backend.signIn();
      return HttpResponse.json({ outcome: ELarkOpenOutcome.SignedIn, user, notice: null });
    });
    const router = renderApp('/lark-link');

    await waitFor(() => expect(router.state.location.pathname).toBe('/lark-link'));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Liên kết tài khoản Lark' }),
    ).toBeInTheDocument();
  });

  it.each([
    [ELarkLoginHint.NotLinked, NOT_LINKED],
    [ELarkLoginHint.LinkUnconfirmed, UNCONFIRMED],
  ])('shows the login screen with the line for %s under "Đăng nhập" (A2)', async (hint, line) => {
    startServer(() => passwordNeeded(hint));
    renderApp('/');

    expect(await screen.findByText(line)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Đăng nhập' })).toBeInTheDocument();
  });

  it('sends the ticket of the opening with the login that follows', async () => {
    const backend = startServer(() => passwordNeeded(ELarkLoginHint.None, 'ticket-1'));
    const logins: unknown[] = [];
    server.use(
      http.post('*/api/auth/login', async ({ request }) => {
        logins.push(await request.json());
        backend.signIn();
        return HttpResponse.json({ user, notice: null });
      }),
    );
    renderApp('/');

    await userEvent.type(await screen.findByLabelText('Email'), 'qc@mindra.vn');
    await userEvent.type(screen.getByLabelText('Mật khẩu'), 'password123');
    await userEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }));

    expect(await findHome()).toBeInTheDocument();
    expect(logins).toEqual([
      { email: 'qc@mindra.vn', password: 'password123', larkTicket: 'ticket-1' },
    ]);
    expect(screen.queryByText(NOT_LINKED)).not.toBeInTheDocument();
  });

  it('shows the login screen when Lark gives no code, without a line (A2)', async () => {
    lark.requestLarkCode.mockResolvedValue(null);
    startServer(() => passwordNeeded(ELarkLoginHint.None));
    renderApp('/');

    expect(await screen.findByRole('button', { name: 'Đăng nhập' })).toBeInTheDocument();
    expect(openings).toEqual([{}]);
    expect(screen.queryByText(NOT_LINKED)).not.toBeInTheDocument();
    expect(screen.queryByText(UNCONFIRMED)).not.toBeInTheDocument();
  });

  it.each([
    [EApiErrorCode.AccountLocked, 'Tài khoản đã bị khóa. Hãy liên hệ quản trị viên'],
    [
      EApiErrorCode.AccountLockedResigned,
      'Tài khoản đã bị khóa vì bạn đã nghỉ việc. Nếu bạn vẫn đang làm, hãy báo bộ phận Nhân sự',
    ],
  ])('tells the lock of the account at once, before any password (E1): %s', async (code, text) => {
    startServer(() => HttpResponse.json({ code, message: code }, { status: 403 }));
    renderApp('/');

    expect(await screen.findByText(text)).toBeInTheDocument();
    expect(screen.getByLabelText('Mật khẩu')).toHaveValue('');
  });

  it('keeps a session Lark confirms the user of', async () => {
    startServer(() => HttpResponse.json({ outcome: ELarkOpenOutcome.Continued }), {
      isSignedIn: true,
    });
    const router = renderApp('/lark-link');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Liên kết tài khoản Lark' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/lark-link');
  });

  it('forgets a session the server ended because Lark is open as someone else (A9)', async () => {
    const backend = startServer(
      () => {
        backend.signOut();
        return passwordNeeded(ELarkLoginHint.NotLinked);
      },
      { isSignedIn: true },
    );
    const router = renderApp('/lark-link');

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
    expect(await screen.findByText(NOT_LINKED)).toBeInTheDocument();
    expect(screen.queryByText(SESSION_ENDED)).not.toBeInTheDocument();
  });

  it('keeps the session through a reload, whatever the email of Lark', async () => {
    startServer(() => passwordNeeded(ELarkLoginHint.None), { isSignedIn: true });
    stubReload();
    const router = renderApp('/lark-link');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Liên kết tài khoản Lark' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/lark-link');
    expect(openings).toEqual([]);
    expect(lark.requestLarkCode).not.toHaveBeenCalled();
  });

  it('asks Lark at a reload once no session is left', async () => {
    const backend = startServer(() => {
      backend.signIn();
      return HttpResponse.json({ outcome: ELarkOpenOutcome.SignedIn, user, notice: null });
    });
    stubReload();
    renderApp('/');

    expect(await findHome()).toBeInTheDocument();
    expect(openings).toEqual([{ code: 'code-1' }]);
  });

  it('behaves as in a browser while Lark is not connected', async () => {
    startServer(() => passwordNeeded(ELarkLoginHint.NotLinked), { appId: null });
    renderApp('/');

    expect(await screen.findByRole('button', { name: 'Đăng nhập' })).toBeInTheDocument();
    expect(openings).toEqual([]);
    expect(lark.requestLarkCode).not.toHaveBeenCalled();
  });

  it('signs in again at the home page when the session ran out and Lark still vouches (A6)', async () => {
    const backend = startServer(() => {
      backend.signIn();
      return HttpResponse.json({ outcome: ELarkOpenOutcome.SignedIn, user, notice: null });
    });
    const router = renderApp('/login?reason=session-ended&next=%2Flark-link');

    expect(await findHome()).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
    expect(openings).toEqual([{ code: 'code-1' }]);
    expect(screen.queryByText(SESSION_ENDED)).not.toBeInTheDocument();
  });

  it('shows the login screen and why when the session ran out and a password is needed (E3)', async () => {
    startServer(() => passwordNeeded(ELarkLoginHint.None));
    renderApp('/login?reason=session-ended&next=%2Flark-link');

    expect(await screen.findByText(SESSION_ENDED)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Đăng nhập' })).toBeInTheDocument();
    expect(openings).toHaveLength(1);
  });
});
