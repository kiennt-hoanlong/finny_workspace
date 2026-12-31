import { StrictMode } from 'react';

import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EJournalEntryAction,
  EJournalEntryStatus,
  ELoginNotice,
  EPartnerImportStatus,
  EPermissionAction,
  ERecordHistoryChange,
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
import { authKeys } from '@/features/auth';
import { PARTNER_IMPORT_POLL_MS } from '@/features/partner';
import { I18nProvider } from '@/i18n';
import { beginWorkingCompanyChange } from '@/lib';
import {
  composeHistoryEntry,
  composeHistoryPage,
  hoanLongFixture,
  journalEntryDetailFixture,
  mindraFixture,
  partnerImportFixture,
  partnerImportPageFixture,
  server,
  sessionUserFixture,
  stubModalDialogs,
  stubViewportWidth,
} from '@/test-utils';
import { ToastProvider } from '@mindra-ui';

import { routes } from './router';

import type { ILoginNotice, IScreenCheckInput } from '@finny/shared';
import type { RouteObject } from 'react-router';

const { Fin01, Fin01Hr, Fin02, Fin03, Fin13, Fin21 } = EAuditModule;
const { View, Create, Update, Post, AmendPosted } = EPermissionAction;
const NO_PERMISSION = 'Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên';
const ID = '3f0f7a52-6f0e-4d0a-9a49-0d7f7a1c0b11';
const view = (module: EAuditModule): string => composePermissionCode(module, View);

/** Every address under "Hệ thống" that needs a cell, with the cell its refusal names. */
const SYSTEM_PAGES: [string, EAuditModule][] = [
  [APP_PATHS.system, Fin01],
  [APP_PATHS.users, Fin01],
  [APP_PATHS.companies, Fin01],
  [`${APP_PATHS.companies}/${ID}`, Fin01],
  [APP_PATHS.departments, Fin01Hr],
  [APP_PATHS.employees, Fin01Hr],
  [`${APP_PATHS.employees}/${ID}`, Fin01Hr],
  [APP_PATHS.roles, Fin01],
  [APP_PATHS.accessReview, Fin01],
  [APP_PATHS.sessions, Fin01],
];

const NO_BOOKS = 'Bạn không có quyền xem sổ kế toán tại Hoàn Long. Hãy liên hệ quản trị viên';
const ADMINISTRATOR =
  'Vai trò Quản trị không xem, không sửa số liệu kế toán. Hãy nhờ Kế toán trưởng nếu cần số liệu';

/** Every address of the router that has a page, its parameters filled in. */
const listAddresses = (entries: RouteObject[], parent = ''): string[] =>
  entries.flatMap(({ path = '', index, element, children }) => {
    const own = path.startsWith('/') ? path : `${parent}/${path}`.replace(/\/$/, '');
    if (children) return listAddresses(children, path ? own : parent);
    if (element === undefined) return [];
    return [(index ? parent || '/' : own).replace(/:\w+/g, ID)];
  });

/** The pages that need no cell, and the login page. A page added anywhere else declares its cell. */
const OPEN_PAGES = [
  APP_PATHS.overview,
  '/*',
  '/login',
  '/profile',
  '/change-password',
  APP_PATHS.payrollApprovals,
  APP_PATHS.ceoApprovals,
  `${APP_PATHS.partners}/code-changes/${ID}`,
];
/** The server decides on it, and logs its own refusal (QT-10a). */
const ACCOUNT_PAGE = `${APP_PATHS.users}/${ID}`;

let calls: string[] = [];
let checks: IScreenCheckInput[] = [];

const refuse = () => HttpResponse.json({ code: EApiErrorCode.PermissionDenied }, { status: 403 });

const recordCall = ({ request }: { request: Request }): void => {
  const [, path] = new URL(request.url).pathname.split('/api/backend');
  if (path) calls.push(`${request.method} ${path}`);
};

const beSignedIn = (user = sessionUserFixture): void => {
  server.use(http.get('*/api/backend/auth/me', () => HttpResponse.json(user)));
};

/** Strict, as `main.tsx` renders it: an effect that must run once runs twice here if it can. */
const renderApp = (route: string) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const router = createMemoryRouter(routes, { initialEntries: [APP_PATHS.overview, route] });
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
  const settle = async (): Promise<void> =>
    waitFor(() => expect(queryClient.isFetching() + queryClient.isMutating()).toBe(0));
  return { router, queryClient, settle };
};

type TApp = ReturnType<typeof renderApp>;

const expectRefusedToHome = async (
  { router, settle }: TApp,
  sentence = NO_PERMISSION,
): Promise<void> => {
  const dialog = await screen.findByRole('dialog');
  expect(within(dialog).getByText(sentence)).toBeInTheDocument();
  // The home page stands behind the dialog, and the sentence is not on it a second time.
  expect(
    await screen.findByText('Kế toán nội bộ cho các pháp nhân của Hoàn Long'),
  ).toBeInTheDocument();
  expect(router.state.location.pathname).toBe(APP_PATHS.overview);
  expect(screen.getAllByText(sentence)).toHaveLength(1);
  await settle();
};

const closeDialog = async (): Promise<void> => {
  await userEvent.click(screen.getByRole('button', { name: 'Đóng' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
};

beforeEach(() => {
  stubViewportWidth(1440);
  stubModalDialogs();
  calls = [];
  checks = [];
  server.use(
    http.post('*/api/backend/access/screen-checks', async ({ request }) => {
      checks.push((await request.json()) as IScreenCheckInput);
      return refuse();
    }),
    http.get('*/api/backend/approvals/access', () => HttpResponse.json({ isVisible: false })),
  );
  server.events.on('request:start', recordCall);
});

afterEach(() => {
  server.events.removeListener('request:start', recordCall);
  focusManager.setFocused(undefined);
  onlineManager.setOnline(true);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('a page under "Hệ thống" opened without its cell (FIN-01 mục 6 dòng 11)', () => {
  it.each(SYSTEM_PAGES)(
    'leads from %s to the home page with the dialog, telling the server once (H01, H03, E05, E06)',
    async (path, module) => {
      beSignedIn({ ...sessionUserFixture, permissions: [] });
      const app = renderApp(path);

      await expectRefusedToHome(app);
      act(() => {
        focusManager.setFocused(false);
        focusManager.setFocused(true);
        onlineManager.setOnline(false);
        onlineManager.setOnline(true);
      });
      await app.settle();

      expect(checks).toEqual([{ module, action: View, path }]);
      // Nothing of the page is asked for: each refused read would be one more line in the log.
      const pageReads = calls.filter((call) =>
        /^GET \/(users|companies|departments|employees|roles|role-assignments|sessions|login-attempts)/.test(
          call,
        ),
      );
      expect(pageReads).toEqual([]);
      await closeDialog();
      expect(app.router.state.location.pathname).toBe(APP_PATHS.overview);
    },
  );

  it('does not come back to the page, nor to the dialog, on Back and Forward (E01)', async () => {
    beSignedIn({ ...sessionUserFixture, permissions: [] });
    const app = renderApp(APP_PATHS.users);
    await expectRefusedToHome(app);
    await closeDialog();

    await act(async () => app.router.navigate(-1));
    expect(app.router.state.location.pathname).toBe(APP_PATHS.overview);
    await act(async () => app.router.navigate(1));
    expect(app.router.state.location.pathname).toBe(APP_PATHS.overview);
    await app.settle();

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(checks).toHaveLength(1);
  });

  it('shows the dialog and tells the server again when the page is opened again', async () => {
    beSignedIn({ ...sessionUserFixture, permissions: [] });
    const app = renderApp(APP_PATHS.users);
    await expectRefusedToHome(app);
    await closeDialog();

    await act(async () => app.router.navigate(APP_PATHS.users));

    await expectRefusedToHome(app);
    expect(checks).toHaveLength(2);
  });

  it('leads home all the same when the report is over the limit, and does not repeat it (E03)', async () => {
    let reports = 0;
    server.use(
      http.post('*/api/backend/access/screen-checks', () => {
        reports += 1;
        return HttpResponse.json({ code: EApiErrorCode.RateLimited }, { status: 429 });
      }),
    );
    beSignedIn({ ...sessionUserFixture, permissions: [] });
    const app = renderApp(APP_PATHS.users);

    await expectRefusedToHome(app);
    expect(reports).toBe(1);
  });

  it('keeps what the login had to say about the default company (E04)', async () => {
    const loginNotice: ILoginNotice = {
      code: ELoginNotice.DefaultCompanyInactive,
      defaultCompanyName: mindraFixture.name,
    };
    beSignedIn({ ...sessionUserFixture, permissions: [] });
    const app = renderApp(APP_PATHS.overview);
    await app.settle();

    await act(async () => app.router.navigate(APP_PATHS.users, { state: { loginNotice } }));

    await expectRefusedToHome(app);
    expect(app.router.state.location.state).toEqual({ loginNotice });
  });
});

describe('a change of company (FIN-01 UC 4.3)', () => {
  it('goes home without the dialog, and Back to a page the new company closes shows it (H02, TASK-1383)', async () => {
    const atHoanLong = { ...sessionUserFixture, permissions: [view(Fin01Hr)] };
    beSignedIn(atHoanLong);
    server.use(
      http.get('*/api/backend/auth/companies', () =>
        HttpResponse.json([hoanLongFixture, mindraFixture]),
      ),
      http.post('*/api/backend/auth/active-company', () =>
        HttpResponse.json({ ...atHoanLong, permissions: [], activeCompany: mindraFixture }),
      ),
    );
    const app = renderApp(APP_PATHS.employees);
    await userEvent.click(await screen.findByRole('button', { name: /HL · Hoàn Long/ }));
    await userEvent.click(screen.getByRole('menuitemradio', { name: /MDR · Mindra/ }));
    await waitFor(() => expect(app.router.state.location.pathname).toBe(APP_PATHS.overview));
    await app.settle();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(checks).toEqual([]);

    await act(async () => app.router.navigate(-1));

    await expectRefusedToHome(app);
    expect(screen.getByRole('button', { name: /MDR · Mindra/, hidden: true })).toBeInTheDocument();
    expect(checks).toEqual([{ module: Fin01Hr, action: View, path: APP_PATHS.employees }]);
  });
});

describe('a cell lost while its page is open (FIN-01 QT-26)', () => {
  it.each([APP_PATHS.departments, APP_PATHS.system])(
    'leads home from %s with the dialog, reporting nothing: nobody opened a page (E09)',
    async (path) => {
      const user = { ...sessionUserFixture, permissions: [view(Fin01Hr)] };
      beSignedIn(user);
      const app = renderApp(path);
      await screen.findByRole('heading', { level: 1 });
      await app.settle();

      act(() => {
        app.queryClient.setQueryData(authKeys.session, { ...user, permissions: [] });
      });

      await expectRefusedToHome(app);
      expect(checks).toEqual([]);
    },
  );

  it('takes a form not saved down with the page, sending nothing of it (E10)', async () => {
    const user = {
      ...sessionUserFixture,
      permissions: [view(Fin01), composePermissionCode(Fin01, EPermissionAction.Create)],
    };
    beSignedIn(user);
    const app = renderApp(APP_PATHS.users);
    await userEvent.click(await screen.findByRole('button', { name: 'Thêm người dùng' }));
    const form = await screen.findByRole('dialog');
    await userEvent.type(within(form).getAllByRole('textbox')[0] as HTMLElement, 'Lan');

    act(() => {
      app.queryClient.setQueryData(authKeys.session, { ...user, permissions: [] });
    });

    await waitFor(() => expect(form).not.toBeInTheDocument());
    await expectRefusedToHome(app);
    expect(calls.filter((call) => !call.startsWith('GET '))).toEqual([]);
  });
});

describe('the overview of "Hệ thống" (FIN-21 UC 4.9 bước 4)', () => {
  it('waits for a slow answer, then opens the requests to whoever takes part in one (E07)', async () => {
    server.use(
      http.get('*/api/backend/approvals/access', async () => {
        await delay(80);
        return HttpResponse.json({ isVisible: true });
      }),
    );
    beSignedIn({ ...sessionUserFixture, permissions: [] });
    const app = renderApp(APP_PATHS.system);
    const visited: string[] = [];
    app.router.subscribe(({ location }) => visited.push(location.pathname));

    await waitFor(() => expect(app.router.state.location.pathname).toBe(APP_PATHS.ceoApprovals));
    await app.settle();

    expect(visited).not.toContain(APP_PATHS.overview);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(checks).toEqual([]);
  });

  it('leads home when that answer fails (E11)', async () => {
    server.use(
      http.get('*/api/backend/approvals/access', () => HttpResponse.json({}, { status: 500 })),
    );
    beSignedIn({ ...sessionUserFixture, permissions: [] });
    const app = renderApp(APP_PATHS.system);

    await expectRefusedToHome(app);
    expect(checks).toHaveLength(1);
  });

  it('has an entry in the menu for View on FIN-21 alone, which opens "Nhật ký" (FIN-21 UC-02)', async () => {
    beSignedIn({ ...sessionUserFixture, permissions: [view(Fin21)] });
    renderApp(APP_PATHS.overview);

    const menu = await screen.findByRole('navigation', { name: 'Menu chính' });
    expect(await within(menu).findByRole('link', { name: 'Hệ thống' })).toBeInTheDocument();
  });
});

describe('"Nhật ký" opened without the View cell of FIN-21 (FIN-21 UC-02 E1, issue #134)', () => {
  const NO_LOG = 'Bạn không có quyền xem nhật ký tại Hoàn Long. Hãy liên hệ quản trị viên';

  it('leads home with the sentence that names the company, one report and no read (R34, R37)', async () => {
    beSignedIn({ ...sessionUserFixture, permissions: [view(Fin02)] });
    const app = renderApp(APP_PATHS.auditLogs);

    await expectRefusedToHome(app, NO_LOG);

    expect(checks).toEqual([{ module: Fin21, action: View, path: APP_PATHS.auditLogs }]);
    expect(calls.filter((call) => call.startsWith('GET /audit-logs'))).toEqual([]);
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).queryByRole('link')).not.toBeInTheDocument();
    await closeDialog();
  });

  it('names the company the session works in (R36)', async () => {
    beSignedIn({ ...sessionUserFixture, permissions: [], activeCompany: mindraFixture });
    const app = renderApp(APP_PATHS.auditLogs);

    await expectRefusedToHome(
      app,
      `Bạn không có quyền xem nhật ký tại ${mindraFixture.name}. Hãy liên hệ quản trị viên`,
    );
  });

  it('tells an administrator why, with a link to the users page under the sentence (R35)', async () => {
    beSignedIn({ ...sessionUserFixture, permissions: [view(Fin01)], isAdministrator: true });
    const app = renderApp(APP_PATHS.auditLogs);

    await expectRefusedToHome(app, ADMINISTRATOR);
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('link', { name: 'Về trang Người dùng' }),
    );

    await waitFor(() => expect(app.router.state.location.pathname).toBe(APP_PATHS.users));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(checks).toHaveLength(1);
  });

  it('opens for a holder of the cell, without any report (H60)', async () => {
    server.use(
      http.get('*/api/backend/audit-logs/filter-options', () =>
        HttpResponse.json({ success: true, data: { companies: [], actors: [], objectTypes: [] } }),
      ),
      http.get('*/api/backend/audit-logs', () =>
        HttpResponse.json({
          success: true,
          data: [],
          meta: { page: 1, limit: 50, total: 0, totalPages: 0 },
        }),
      ),
    );
    beSignedIn({ ...sessionUserFixture, permissions: [view(Fin21)] });
    const app = renderApp(APP_PATHS.auditLogs);

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Nhật ký truy cập' }),
    ).toBeInTheDocument();
    expect(await screen.findByText('Không tìm thấy kết quả phù hợp')).toBeInTheDocument();
    await app.settle();
    expect(checks).toEqual([]);
    expect(app.router.state.location.pathname).toBe(APP_PATHS.auditLogs);
  });
});

describe('the account page, which the server decides on (FIN-01 QT-10a)', () => {
  it('leads home when the server refuses, which has logged it already (E08)', async () => {
    server.use(http.get('*/api/backend/users/:id', refuse));
    beSignedIn({ ...sessionUserFixture, permissions: [] });
    const app = renderApp(`${APP_PATHS.users}/${ID}`);

    await expectRefusedToHome(app);
    expect(checks).toEqual([]);
    expect(calls.filter((call) => call === `GET /users/${ID}`)).toHaveLength(1);
  });
});

describe('the pages that need no cell', () => {
  it.each([
    APP_PATHS.overview,
    '/profile',
    APP_PATHS.payrollApprovals,
    APP_PATHS.ceoApprovals,
    `${APP_PATHS.partners}/code-changes/${ID}`,
    APP_PATHS.cash,
    '/no-such-page',
  ])('leaves %s as it is (R03)', async (path) => {
    beSignedIn({ ...sessionUserFixture, permissions: [] });
    const app = renderApp(path);
    await screen.findByRole('navigation', { name: 'Menu chính' });
    await app.settle();

    expect(app.router.state.location.pathname).toBe(path);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(checks).toEqual([]);
  });

  it('opens a page an inactive company lets the user view, and closes the others (R04)', async () => {
    beSignedIn({
      ...sessionUserFixture,
      activeCompany: { ...hoanLongFixture, isActive: false },
      permissions: [view(Fin01Hr), view(Fin02)],
    });
    const app = renderApp(APP_PATHS.departments);
    await screen.findByRole('heading', { level: 1, name: 'Phòng ban' });

    await act(async () => app.router.navigate(APP_PATHS.users));

    await expectRefusedToHome(app);
  });
});

describe('every page that needs a cell (FIN-01 mục 6 dòng 11, QT-34 h)', () => {
  const closed = listAddresses(routes).filter(
    (path) => !OPEN_PAGES.includes(path) && path !== ACCOUNT_PAGE,
  );

  it.each(closed)(
    'leads from %s home, with one report and no read of its own (H03)',
    async (path) => {
      beSignedIn({ ...sessionUserFixture, permissions: [] });
      const app = renderApp(path);

      expect(await screen.findByRole('dialog')).toBeInTheDocument();
      await waitFor(() => expect(app.router.state.location.pathname).toBe(APP_PATHS.overview));
      await app.settle();

      expect(checks).toHaveLength(1);
      expect(checks[0]?.path).toBe(path);
      const pageReads = calls.filter((call) =>
        /^GET \/(accounts|accounting|cash|currencies|default|expense|fiscal|general|journal|ledger|misa|numbering|partners|partner-(import|merge)|payroll-imports|projects|report|sample|trial|voucher|balance)/.test(
          call,
        ),
      );
      expect(pageReads).toEqual([]);
    },
  );
});

describe('a page the server refuses to read, open by a session read before (QT-33 d, FIN-03 4b)', () => {
  /** Every cell a page of the app asks for. */
  const ALL_CELLS = [Fin01, Fin01Hr, Fin02, Fin03, Fin13, Fin21].flatMap((module) =>
    [View, Create, Update, Post, AmendPosted].map((action) =>
      composePermissionCode(module, action),
    ),
  );
  const holder = { ...sessionUserFixture, permissions: ALL_CELLS };
  /** Signed in with every cell; from the first refused read on, the server answers `after`. */
  const loseCells = (after: typeof sessionUserFixture): void => {
    let isRefused = false;
    server.use(
      http.get('*/api/backend/*', ({ request }) => {
        const { pathname } = new URL(request.url);
        if (pathname.endsWith('/auth/me')) {
          return HttpResponse.json(isRefused ? after : holder);
        }
        if (pathname.endsWith('/auth/session')) return new HttpResponse(null, { status: 204 });
        if (pathname.endsWith('/auth/companies')) {
          return HttpResponse.json([hoanLongFixture, mindraFixture]);
        }
        if (pathname.endsWith('/approvals/access')) return HttpResponse.json({ isVisible: false });
        // Asked by the frame, of everyone.
        if (pathname.includes('/me/')) return HttpResponse.json({}, { status: 404 });
        isRefused = true;
        return refuse();
      }),
    );
  };
  const closed = listAddresses(routes).filter(
    (path) => !OPEN_PAGES.includes(path) && path !== ACCOUNT_PAGE,
  );
  /** They read nothing before the user acts, so nothing is refused. */
  const SILENT = [APP_PATHS.system, APP_PATHS.catalogs, `${APP_PATHS.partners}/new`];

  it.each(closed.filter((path) => !SILENT.includes(path)))(
    'leads from %s home once the cell is gone, reporting nothing more (E17)',
    async (path) => {
      loseCells({ ...sessionUserFixture, permissions: [] });
      const app = renderApp(path);

      expect(await screen.findByRole('dialog')).toBeInTheDocument();
      await waitFor(() => expect(app.router.state.location.pathname).toBe(APP_PATHS.overview));
      await app.settle();

      expect(checks).toEqual([]);
      const menu = screen.getByRole('navigation', { name: 'Menu chính', hidden: true });
      expect(within(menu).queryByText('Hệ thống')).not.toBeInTheDocument();
    },
  );

  it('stays when what was refused is not the cell of the page', async () => {
    loseCells(holder);
    const app = renderApp(APP_PATHS.accounts);
    await waitFor(() => expect(calls.filter((call) => call === 'GET /auth/me')).toHaveLength(2));
    await app.settle();

    expect(app.router.state.location.pathname).toBe(APP_PATHS.accounts);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(calls.filter((call) => call === 'GET /auth/me')).toHaveLength(2);
  });

  it('stays, with its refusal, when the permissions cannot be read again', async () => {
    loseCells(holder);
    let reads = 0;
    server.use(
      http.get('*/api/backend/auth/me', () => {
        reads += 1;
        return reads === 1 ? HttpResponse.json(holder) : HttpResponse.json({}, { status: 500 });
      }),
    );
    const app = renderApp(APP_PATHS.accounts);
    await waitFor(() => expect(reads).toBe(2));
    await app.settle();

    expect(app.router.state.location.pathname).toBe(APP_PATHS.accounts);
    expect(app.queryClient.getQueryData(authKeys.session)).toEqual(holder);
  });

  it('leads home when another tab moved the session, keeping the company of the tab (E16)', async () => {
    loseCells({ ...sessionUserFixture, permissions: [], activeCompany: mindraFixture });
    const app = renderApp(APP_PATHS.partners);

    await expectRefusedToHome(app);
    expect(checks).toEqual([]);
    expect(app.queryClient.getQueryData(authKeys.session)).toEqual(holder);
    // Opened again, the page is judged anew: the session may be back by then.
    await closeDialog();
    server.use(http.get('*/api/backend/auth/me', () => HttpResponse.json(holder)));
    await act(async () => app.router.navigate(APP_PATHS.partners));
    await app.settle();
    expect(app.router.state.location.pathname).toBe(APP_PATHS.partners);
  });

  /** The page is on screen with its data; then another tab moves the session to Mindra, which closes it. */
  const moveSession = (): { asked: unknown[] } => {
    const asked: unknown[] = [];
    let isBack = false;
    server.use(
      http.get('*/api/backend/*', ({ request }) => {
        const { pathname } = new URL(request.url);
        if (isBack) return undefined;
        if (pathname.endsWith('/auth/me')) {
          return HttpResponse.json({
            ...sessionUserFixture,
            permissions: [],
            activeCompany: mindraFixture,
          });
        }
        if (/\/(auth\/(session|companies)|approvals\/access|me\/)/.test(pathname)) return undefined;
        return refuse();
      }),
      http.post('*/api/backend/auth/active-company', async ({ request }) => {
        asked.push(await request.json());
        isBack = true;
        return HttpResponse.json(holder);
      }),
    );
    return { asked };
  };
  const signInAsHolder = (): void => {
    beSignedIn(holder);
    server.use(
      http.get('*/api/backend/auth/companies', () =>
        HttpResponse.json([hoanLongFixture, mindraFixture]),
      ),
    );
  };
  const chooseOwnCompany = async (): Promise<void> => {
    await userEvent.click(screen.getByRole('button', { name: /HL · Hoàn Long/ }));
    await userEvent.click(screen.getByRole('menuitemradio', { name: /HL · Hoàn Long/ }));
  };
  const comeBackToTheWindow = (): void =>
    act(() => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });

  it('keeps what was typed when the page is read again elsewhere, and takes the session back (E18)', async () => {
    signInAsHolder();
    const app = renderApp(`${APP_PATHS.partners}/${ID}/edit`);
    const name = await screen.findByRole('textbox', { name: /^Tên đối tác/ });
    await app.settle();
    await userEvent.clear(name);
    await userEvent.type(name, 'An Phát mới');
    const { asked } = moveSession();

    comeBackToTheWindow();
    await waitFor(() => expect(calls.filter((call) => call === 'GET /auth/me')).toHaveLength(2));
    await app.settle();
    expect(screen.getByRole('textbox', { name: /^Tên đối tác/ })).toHaveValue('An Phát mới');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await chooseOwnCompany();
    await waitFor(() => expect(asked).toEqual([{ companyId: hoanLongFixture.id }]));
    await app.settle();
    expect(screen.getByRole('textbox', { name: /^Tên đối tác/ })).toHaveValue('An Phát mới');
  });

  it('keeps the dialog over an account when the account is read again elsewhere (E18)', async () => {
    signInAsHolder();
    const app = renderApp(ACCOUNT_PAGE);
    await userEvent.click(await screen.findByRole('button', { name: 'Sửa' }));
    const name = within(screen.getByRole('dialog')).getByRole('textbox', { name: /Họ và tên/ });
    await app.settle();
    await userEvent.type(name, ' sửa');
    const typed = (name as HTMLInputElement).value;
    moveSession();

    comeBackToTheWindow();
    await waitFor(() => expect(calls.filter((call) => call === 'GET /auth/me')).toHaveLength(2));
    await app.settle();

    expect(app.router.state.location.pathname).toBe(ACCOUNT_PAGE);
    expect(name).toBeInTheDocument();
    expect(name).toHaveValue(typed);
  });

  it.each([
    [APP_PATHS.journalEntryNew, /Diễn giải/],
    [`${APP_PATHS.journalEntries}/${ID}/amend`, 'Lý do sửa'],
  ])(
    'keeps what was typed at %s when the page is read again elsewhere (E18)',
    async (path, label) => {
      signInAsHolder();
      server.use(
        http.get('*/api/backend/journal-entries/:id', () =>
          HttpResponse.json({
            ...journalEntryDetailFixture,
            status: EJournalEntryStatus.Posted,
            entryNumber: 'BT-2027-00002',
            allowedActions: [EJournalEntryAction.Amend],
          }),
        ),
      );
      const app = renderApp(path);
      const [box] = await screen.findAllByRole('textbox', { name: label });
      await app.settle();
      await userEvent.type(box as HTMLElement, 'An Phát');
      const typed = (box as HTMLInputElement).value;
      moveSession();

      comeBackToTheWindow();
      await waitFor(() => expect(calls.filter((call) => call === 'GET /auth/me')).toHaveLength(2));
      await app.settle();

      expect(app.router.state.location.pathname).toBe(path);
      expect(box).toBeInTheDocument();
      expect(box).toHaveValue(typed);
    },
  );

  it('tells the user who asked for more of a list that it was refused (E29)', async () => {
    signInAsHolder();
    server.use(
      http.get('*/api/backend/users/:id/history', () =>
        HttpResponse.json(
          composeHistoryPage(
            Array.from({ length: 25 }, () =>
              composeHistoryEntry({ change: ERecordHistoryChange.Deactivated }),
            ),
          ),
        ),
      ),
    );
    const app = renderApp(ACCOUNT_PAGE);
    await userEvent.click(await screen.findByRole('tab', { name: 'Lịch sử thay đổi' }));
    const more = await screen.findByRole('button', { name: 'Xem thêm' });
    await app.settle();
    moveSession();

    await userEvent.click(more);
    await app.settle();

    expect(await screen.findByRole('button', { name: 'Tải lại' })).toBeInTheDocument();
    // The history shows none of its rows once refused.
    expect(screen.queryByRole('button', { name: 'Xem thêm' })).not.toBeInTheDocument();
    expect(app.router.state.location.pathname).toBe(ACCOUNT_PAGE);
  });

  it('asks before another company takes a partner not saved with it (UC 4.3, 2a, E27)', async () => {
    signInAsHolder();
    const { asked } = moveSession();
    beSignedIn(holder);
    server.use(http.get('*/api/backend/partners/:id', () => undefined));
    const app = renderApp(`${APP_PATHS.partners}/new`);
    await userEvent.type(await screen.findByRole('textbox', { name: /^Tên đối tác/ }), 'An Phát');

    await userEvent.click(screen.getByRole('button', { name: /HL · Hoàn Long/ }));
    await userEvent.click(screen.getByRole('menuitemradio', { name: /MDR · Mindra/ }));

    expect(await screen.findByText(/Dữ liệu chưa lưu sẽ mất/)).toBeInTheDocument();
    expect(asked).toEqual([]);
    expect(app.router.state.location.pathname).toBe(`${APP_PATHS.partners}/new`);
  });

  it('stops reading an import that runs, once refused elsewhere (E28)', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    signInAsHolder();
    server.use(
      http.get('*/api/backend/partner-imports', () =>
        HttpResponse.json({
          ...partnerImportPageFixture,
          items: [{ ...partnerImportFixture, status: EPartnerImportStatus.Pending }],
        }),
      ),
    );
    const reads = (): number =>
      calls.filter((call) => call.startsWith('GET /partner-imports')).length;
    renderApp(`${APP_PATHS.partners}/import`);
    await waitFor(() => expect(reads()).toBeGreaterThan(0));
    await act(async () => vi.advanceTimersByTimeAsync(PARTNER_IMPORT_POLL_MS * 2));
    const before = reads();
    // It repeats while the import runs, or the rest of the test says nothing.
    expect(before).toBeGreaterThan(1);
    moveSession();

    await act(async () => vi.advanceTimersByTimeAsync(PARTNER_IMPORT_POLL_MS * 6));
    vi.useRealTimers();

    expect(reads() - before).toBe(1);
  });

  it('shows the refusal of a page read again when the permissions cannot be read (E20)', async () => {
    signInAsHolder();
    const app = renderApp(`${APP_PATHS.partners}/${ID}`);
    await screen.findByRole('heading', { level: 1 });
    await app.settle();
    moveSession();
    server.use(http.get('*/api/backend/auth/me', () => HttpResponse.json({}, { status: 500 })));

    comeBackToTheWindow();

    expect(await screen.findByRole('heading', { name: NO_PERMISSION })).toBeInTheDocument();
    expect(app.router.state.location.pathname).toBe(`${APP_PATHS.partners}/${ID}`);
  });

  it('takes the session back from the home page it led to (E24)', async () => {
    signInAsHolder();
    const app = renderApp(APP_PATHS.overview);
    await app.settle();
    const { asked } = moveSession();
    await act(async () => app.router.navigate(APP_PATHS.partners));
    await expectRefusedToHome(app);
    await closeDialog();

    await chooseOwnCompany();
    await waitFor(() => expect(asked).toEqual([{ companyId: hoanLongFixture.id }]));
    await app.settle();
    await act(async () => app.router.navigate(APP_PATHS.partners));
    await app.settle();

    expect(app.router.state.location.pathname).toBe(APP_PATHS.partners);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('drops an answer about the company of before a change (E25)', async () => {
    signInAsHolder();
    const app = renderApp(APP_PATHS.overview);
    await app.settle();
    moveSession();
    let answer = (): void => undefined;
    const isAnswered = new Promise<void>((resolve) => {
      answer = resolve;
    });
    server.use(
      http.get('*/api/backend/auth/me', async () => {
        await isAnswered;
        return HttpResponse.json({
          ...sessionUserFixture,
          permissions: [],
          activeCompany: mindraFixture,
        });
      }),
    );
    await act(async () => app.router.navigate(APP_PATHS.partners));
    await waitFor(() => expect(calls.filter((call) => call === 'GET /auth/me')).toHaveLength(2));
    // The session comes back meanwhile, as when the company is chosen again.
    act(() => beginWorkingCompanyChange()());

    answer();
    await app.settle();

    expect(app.router.state.location.pathname).toBe(APP_PATHS.partners);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it.each([
    `${APP_PATHS.partners}/${ID}/edit`,
    APP_PATHS.journalEntryNew,
    `${APP_PATHS.journalEntries}/${ID}/amend`,
  ])('keeps the form page %s when another tab moved the session (UC 4.3, 3b)', async (path) => {
    loseCells({ ...sessionUserFixture, permissions: [], activeCompany: mindraFixture });
    const app = renderApp(path);
    await waitFor(() =>
      expect(calls.filter((call) => call === 'GET /auth/me').length).toBeGreaterThan(1),
    );
    await app.settle();

    expect(app.router.state.location.pathname).toBe(path);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('keeps a page with a dialog open when another tab moved the session (UC 4.3, 3b)', async () => {
    loseCells({ ...sessionUserFixture, permissions: [], activeCompany: mindraFixture });
    const dialog = document.createElement('dialog');
    dialog.setAttribute('open', '');
    document.body.append(dialog);
    const app = renderApp(APP_PATHS.partners);
    await waitFor(() => expect(calls.filter((call) => call === 'GET /auth/me')).toHaveLength(2));
    await app.settle();
    dialog.remove();

    expect(app.router.state.location.pathname).toBe(APP_PATHS.partners);
  });

  it('says a refused write where it was made, and asks for nothing again (R05)', async () => {
    const user = {
      ...sessionUserFixture,
      permissions: [view(Fin01), composePermissionCode(Fin01, Create)],
    };
    beSignedIn(user);
    server.use(http.post('*/api/backend/users', refuse));
    const app = renderApp(APP_PATHS.users);
    await userEvent.click(await screen.findByRole('button', { name: 'Thêm người dùng' }));
    const form = await screen.findByRole('dialog');
    await userEvent.type(within(form).getByRole('textbox', { name: /Họ và tên/ }), 'Lan');
    await userEvent.type(within(form).getByRole('textbox', { name: /Email/ }), 'lan@example.com');
    await userEvent.click(within(form).getByRole('button', { name: 'Lưu' }));

    expect(
      await within(form).findByText('Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên'),
    ).toBeInTheDocument();
    expect(app.router.state.location.pathname).toBe(APP_PATHS.users);
    expect(calls.filter((call) => call === 'GET /auth/me')).toHaveLength(1);
  });
});

describe('a page that needs another cell than View', () => {
  const entry = `${APP_PATHS.journalEntries}/${ID}`;

  it.each([
    [`${APP_PATHS.partners}/new`, Fin03, Create],
    [`${APP_PATHS.partners}/${ID}/edit`, Fin03, Update],
    [`${APP_PATHS.partners}/import`, Fin03, Create],
    [`${APP_PATHS.voucherTypes}/new`, Fin02, Create],
    [APP_PATHS.journalEntryNew, Fin13, Create],
    [`${entry}/edit`, Fin13, Update],
    [`${entry}/amend`, Fin13, AmendPosted],
    [`${entry}/reverse`, Fin13, Post],
  ])(
    'closes %s to who may only view, in the common words (H04, H06, E15)',
    async (path, module, action) => {
      beSignedIn({ ...sessionUserFixture, permissions: [view(module)] });
      const app = renderApp(path);

      await expectRefusedToHome(app);
      expect(checks).toEqual([{ module, action, path }]);
    },
  );
});

describe('the sentence of a module that has its own (MSG-CHUNG-13)', () => {
  it.each([APP_PATHS.ledger, APP_PATHS.journal, APP_PATHS.reconciliation])(
    'names the company at %s (H05)',
    async (path) => {
      beSignedIn({ ...sessionUserFixture, permissions: [view(Fin02)] });

      await expectRefusedToHome(renderApp(path), NO_BOOKS);
    },
  );

  it.each([
    APP_PATHS.accounts,
    `${APP_PATHS.voucherTypes}/new`,
    APP_PATHS.ledger,
    APP_PATHS.journalEntryNew,
  ])('tells an administrator whose work the figures at %s are (E12)', async (path) => {
    beSignedIn({ ...sessionUserFixture, permissions: [view(Fin01)], isAdministrator: true });

    await expectRefusedToHome(renderApp(path), ADMINISTRATOR);
  });

  it('is not said of a later page that has none', async () => {
    beSignedIn({ ...sessionUserFixture, permissions: [] });
    const app = renderApp(APP_PATHS.ledger);
    await expectRefusedToHome(app, NO_BOOKS);
    await closeDialog();

    await act(async () => app.router.navigate(APP_PATHS.users));

    await expectRefusedToHome(app);
  });
});

describe('the "Danh mục" page (issue #12)', () => {
  it('is closed to who may view no catalogue, and open to who may view one (E14)', async () => {
    beSignedIn({ ...sessionUserFixture, permissions: [view(Fin01Hr)] });
    await expectRefusedToHome(renderApp(APP_PATHS.catalogs));
    expect(checks).toEqual([{ module: Fin02, action: View, path: APP_PATHS.catalogs }]);
    cleanup();

    beSignedIn({ ...sessionUserFixture, permissions: [view(Fin03)] });
    const app = renderApp(APP_PATHS.catalogs);
    expect(await screen.findByRole('heading', { level: 1, name: 'Danh mục' })).toBeInTheDocument();
    await app.settle();
    expect(checks).toHaveLength(1);
  });
});
