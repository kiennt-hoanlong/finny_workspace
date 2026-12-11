import { EUserRole } from '@finny/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { server } from '@/test-utils';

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

const signIn = (mustChangePassword = false): void => {
  server.use(
    http.get('*/api/backend/auth/me', () => HttpResponse.json({ ...user, mustChangePassword })),
  );
};

const renderProtected = (route = '/catalogs/partners/new') => {
  const router = createMemoryRouter(
    [
      {
        element: <RequireAuth />,
        children: [
          { path: '/catalogs/partners/new', element: <p>secret</p> },
          { path: '/change-password', element: <p>change password page</p> },
        ],
      },
      { path: '/login', element: <p>login page</p> },
    ],
    { initialEntries: [route] },
  );
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return router;
};

describe('RequireAuth', () => {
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
});
