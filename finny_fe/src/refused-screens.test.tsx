import { StrictMode } from 'react';

import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  ELoginNotice,
  EPermissionAction,
} from '@finny/shared';
import {
  focusManager,
  onlineManager,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { APP_PATHS } from '@/constants';
import { authKeys } from '@/features/auth';
import { I18nProvider } from '@/i18n';
import {
  hoanLongFixture,
  mindraFixture,
  server,
  sessionUserFixture,
  stubModalDialogs,
  stubViewportWidth,
} from '@/test-utils';
import { ToastProvider } from '@mindra-ui';

import { routes } from './router';

import type { ILoginNotice, IScreenCheckInput } from '@finny/shared';

const { Fin01, Fin01Hr, Fin02, Fin21 } = EAuditModule;
const { View } = EPermissionAction;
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

const expectRefusedToHome = async ({ router, settle }: TApp): Promise<void> => {
  const dialog = await screen.findByRole('dialog');
  expect(within(dialog).getByText(NO_PERMISSION)).toBeInTheDocument();
  // The home page stands behind the dialog, and the sentence is not on it a second time.
  expect(
    await screen.findByText('Kế toán nội bộ cho các pháp nhân của Hoàn Long'),
  ).toBeInTheDocument();
  expect(router.state.location.pathname).toBe(APP_PATHS.overview);
  expect(screen.getAllByText(NO_PERMISSION)).toHaveLength(1);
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

  it('has no entry in the menu for View on FIN-21 alone, which opens none of its screens', async () => {
    beSignedIn({ ...sessionUserFixture, permissions: [view(Fin21)] });
    renderApp(APP_PATHS.overview);

    const menu = await screen.findByRole('navigation', { name: 'Menu chính' });
    expect(within(menu).queryByRole('link', { name: 'Hệ thống' })).not.toBeInTheDocument();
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
    '/change-password',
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
