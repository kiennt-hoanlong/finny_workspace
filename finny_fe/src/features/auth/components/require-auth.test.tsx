import { useEffect } from 'react';

import { EApiErrorCode, EUserRole } from '@finny/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { createMemoryRouter, useLocation } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { z } from 'zod';

import { I18nProvider } from '@/i18n';
import { apiClient } from '@/lib';
import { server } from '@/test-utils';
import { ToastProvider, useToast } from '@mindra-ui';

import { RequireAuth } from './require-auth';

import type { TAuthUser } from '../types';

const user = {
  id: 'u-1',
  name: 'Demo',
  email: 'demo@example.com',
  role: EUserRole.User,
  activeCompany: { id: 'c-1', code: 'HL', name: 'Hoan Long', shortName: null, isActive: true },
  mustChangePassword: false,
  permissions: [],
};

const signIn = (mustChangePassword = false, hasResigned = false): void => {
  server.use(
    http.get('*/api/backend/auth/me', () =>
      HttpResponse.json({ ...user, mustChangePassword, hasResigned }),
    ),
  );
};

/** `user` without a role at any company (UC 4.1, 5b), unless `state` says more. */
const signInWithoutRole = (state: Partial<TAuthUser> = {}): void => {
  server.use(
    http.get('*/api/backend/auth/me', () =>
      HttpResponse.json({ ...user, activeCompany: null, hasResigned: false, ...state }),
    ),
  );
};

const reported = vi.fn();
const ReportProbe = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    reported(pathname);
  }, [pathname]);
  return null;
};

/** A page whose refused request is told in the corner, as many lists do. */
const RefusedPage = () => {
  const { showToast } = useToast();
  const handleClick = (): void => {
    showToast('refused in the corner', 'destructive');
    void apiClient('/refused', z.unknown()).catch(() => undefined);
  };
  return (
    <button onClick={handleClick} type="button">
      send
    </button>
  );
};

const renderProtected = (route = '/catalogs/partners/new') => {
  const router = createMemoryRouter(
    [
      {
        element: <RequireAuth refusalReport={<ReportProbe />} />,
        children: [
          { path: '/catalogs/partners/new', element: <p>secret</p> },
          { path: '/catalogs/currencies', element: <RefusedPage /> },
          { path: '/change-password', element: <p>change password page</p> },
          { path: '/profile', element: <p>profile page</p> },
          { path: '*', element: <p>closed page</p> },
        ],
      },
      { path: '/login', element: <p>login page</p> },
    ],
    { initialEntries: [route] },
  );
  render(
    <QueryClientProvider client={new QueryClient()}>
      <I18nProvider locale="vi">
        <ToastProvider>
          <RouterProvider router={router} />
        </ToastProvider>
      </I18nProvider>
    </QueryClientProvider>,
  );
  return router;
};

describe('RequireAuth', () => {
  beforeEach(() => {
    reported.mockClear();
  });

  it('renders the page for a signed-in user', async () => {
    signIn();
    renderProtected();
    expect(await screen.findByText('secret')).toBeInTheDocument();
  });

  it('sends a guest to login with ?next', async () => {
    server.use(
      http.get('*/api/backend/auth/me', () => HttpResponse.json({}, { status: 401 })),
      http.post('*/api/auth/refresh', () => HttpResponse.json({}, { status: 401 })),
    );
    const router = renderProtected();
    expect(await screen.findByText('login page')).toBeInTheDocument();
    expect(router.state.location.search).toBe('?next=%2Fcatalogs%2Fpartners%2Fnew');
  });

  it('sends a user signed in with a temporary password to the change-password page', async () => {
    signIn(true);
    const router = renderProtected();
    expect(await screen.findByText('change password page')).toBeInTheDocument();
    expect(screen.queryByText('secret')).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/change-password');
  });

  it('keeps a user with a temporary password on the change-password page after a reload', async () => {
    signIn(true);
    const router = renderProtected('/change-password');
    expect(await screen.findByText('change password page')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/change-password');
  });

  it.each([
    ['any page', '/catalogs/partners/new', false],
    ['the change-password page', '/change-password', false],
    ['any page, on a temporary password', '/catalogs/partners/new', true],
  ])(
    'takes someone who resigned from %s to the profile, reporting the page asked for once (H52, E67)',
    async (_what, route, mustChangePassword) => {
      signIn(mustChangePassword, true);
      const router = renderProtected(route);

      expect(await screen.findByText('profile page')).toBeInTheDocument();
      expect(router.state.location.pathname).toBe('/profile');
      expect(router.state.historyAction).toBe('REPLACE');
      expect(reported.mock.calls).toEqual([[route]]);
    },
  );

  it('drops the toasts of the page a refusal closes, and reports nothing of it (E80)', async () => {
    signIn();
    server.use(
      http.get('*/api/backend/refused', () =>
        HttpResponse.json({ code: EApiErrorCode.ResignedProfileOnly }, { status: 403 }),
      ),
    );
    renderProtected('/catalogs/currencies');

    await userEvent.click(await screen.findByRole('button', { name: 'send' }));

    expect(await screen.findByText('profile page')).toBeInTheDocument();
    expect(screen.queryByText('refused in the corner')).not.toBeInTheDocument();
    expect(reported).not.toHaveBeenCalled();
  });

  it('keeps a toast while someone still at work moves to another page', async () => {
    signIn();
    server.use(http.get('*/api/backend/refused', () => HttpResponse.json({}, { status: 403 })));
    const router = renderProtected('/catalogs/currencies');
    await userEvent.click(await screen.findByRole('button', { name: 'send' }));

    await act(async () => router.navigate('/catalogs/partners/new'));

    expect(await screen.findByText('secret')).toBeInTheDocument();
    expect(screen.getByText('refused in the corner')).toBeInTheDocument();
  });

  it('leaves someone who resigned on the profile, with nothing to report', async () => {
    signIn(false, true);
    renderProtected('/profile');

    expect(await screen.findByText('profile page')).toBeInTheDocument();
    expect(reported).not.toHaveBeenCalled();
  });

  describe('for a user without a role at any company (UC 4.1, 5b)', () => {
    const NO_PERMISSION = 'Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên';
    const findDialog = async () => screen.findByRole('dialog', { name: NO_PERMISSION });

    it.each(['/', '/catalogs/partners/new', '/khong-co-trang'])(
      'takes them from %s to the profile with one dialog, reporting the page once (H62, H64, E93)',
      async (route) => {
        signInWithoutRole();
        const router = renderProtected(route);

        expect(await screen.findByText('profile page')).toBeInTheDocument();
        expect(await findDialog()).toBeInTheDocument();
        expect(screen.getAllByRole('dialog')).toHaveLength(1);
        expect(router.state.location.pathname).toBe('/profile');
        expect(router.state.historyAction).toBe('REPLACE');
        expect(reported.mock.calls).toEqual([[route]]);
      },
    );

    it.each([
      ['/profile', 'profile page'],
      ['/Profile/', 'profile page'],
      ['/change-password', 'change password page'],
    ])('opens %s, with nothing to say or report (H65, E94)', async (route, page) => {
      signInWithoutRole();
      const router = renderProtected(route);

      expect(await screen.findByText(page)).toBeInTheDocument();
      expect(router.state.location.pathname).toBe(route);
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(reported).not.toHaveBeenCalled();
    });

    it('shows the dialog again only for another page refused, not on Back (H63, E96, E99)', async () => {
      signInWithoutRole();
      const router = renderProtected('/profile');
      await screen.findByText('profile page');
      await act(async () => router.navigate('/catalogs/partners/new'));
      await findDialog();

      await userEvent.click(screen.getByRole('button', { name: 'Đóng' }));
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      await act(async () => router.navigate(-1));
      expect(screen.getByText('profile page')).toBeInTheDocument();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(reported).toHaveBeenCalledTimes(1);

      await act(async () => router.navigate('/catalogs/partners/new'));
      expect(await findDialog()).toBeInTheDocument();
      expect(reported).toHaveBeenCalledTimes(2);
    });

    it('asks for the change of a temporary password first, without the dialog (E102)', async () => {
      signInWithoutRole({ mustChangePassword: true });
      const router = renderProtected();

      expect(await screen.findByText('change password page')).toBeInTheDocument();
      expect(router.state.location.pathname).toBe('/change-password');
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(reported).not.toHaveBeenCalled();
    });

    it('never shows the dialog to someone who resigned (R67, issue #121)', async () => {
      signInWithoutRole({ hasResigned: true });
      renderProtected();

      expect(await screen.findByText('profile page')).toBeInTheDocument();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('leaves a user of an inactive company where they are (R66)', async () => {
      signInWithoutRole({ activeCompany: { ...user.activeCompany, isActive: false } });
      renderProtected();

      expect(await screen.findByText('secret')).toBeInTheDocument();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(reported).not.toHaveBeenCalled();
    });
  });
});
