import { useEffect } from 'react';

import { EApiErrorCode, EUserRole } from '@finny/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { createMemoryRouter, useLocation } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { z } from 'zod';

import { apiClient } from '@/lib';
import { server } from '@/test-utils';
import { ToastProvider, useToast } from '@mindra-ui';

import { RequireAuth } from './require-auth';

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
        ],
      },
      { path: '/login', element: <p>login page</p> },
    ],
    { initialEntries: [route] },
  );
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ToastProvider>
        <RouterProvider router={router} />
      </ToastProvider>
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
});
