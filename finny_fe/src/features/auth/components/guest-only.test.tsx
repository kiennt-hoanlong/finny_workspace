import { EUserRole } from '@finny/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { hoanLongFixture, server } from '@/test-utils';

import { GuestOnly } from './guest-only';

import type { IWorkingCompany } from '@finny/shared';

const signInWith = (
  mustChangePassword: boolean,
  activeCompany: IWorkingCompany | null = hoanLongFixture,
  hasResigned = false,
): void => {
  server.use(
    http.get('*/api/backend/auth/me', () =>
      HttpResponse.json({
        id: 'u-1',
        name: 'Demo',
        email: 'demo@example.com',
        role: EUserRole.User,
        activeCompany,
        mustChangePassword,
        hasResigned,
        permissions: [],
      }),
    ),
  );
};

const renderLogin = () => {
  const router = createMemoryRouter(
    [
      { element: <GuestOnly />, children: [{ path: '/login', element: <p>login page</p> }] },
      { path: '/', element: <p>home page</p> },
      { path: '/reports', element: <p>reports page</p> },
      { path: '/change-password', element: <p>change password page</p> },
      { path: '/profile', element: <p>profile page</p> },
    ],
    { initialEntries: ['/login?next=/reports'] },
  );
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
};

describe('GuestOnly', () => {
  it('sends a signed-in user on to ?next', async () => {
    signInWith(false);
    renderLogin();
    expect(await screen.findByText('reports page')).toBeInTheDocument();
  });

  it('sends a user without a working company to "Hồ sơ của tôi" (UC 4.1, 5b)', async () => {
    signInWith(false, null);
    renderLogin();
    expect(await screen.findByText('profile page')).toBeInTheDocument();
  });

  it('sends someone who resigned to the profile, whatever ?next says (E74)', async () => {
    signInWith(true, null, true);
    renderLogin();
    expect(await screen.findByText('profile page')).toBeInTheDocument();
  });

  it('sends a user with a temporary password to the change password page, whatever ?next says', async () => {
    signInWith(true);
    renderLogin();
    expect(await screen.findByText('change password page')).toBeInTheDocument();
  });
});
