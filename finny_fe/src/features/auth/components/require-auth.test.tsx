import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { createMemoryRouter, RouterProvider } from 'react-router';

import { server } from '@/test-utils';

import { RequireAuth } from './require-auth';

const user = { id: 'u-1', name: 'Demo', email: 'demo@example.com', role: 'USER' };

const renderProtected = () => {
  const router = createMemoryRouter(
    [
      { element: <RequireAuth />, children: [{ path: '/products/new', element: <p>secret</p> }] },
      { path: '/login', element: <p>login page</p> },
    ],
    { initialEntries: ['/products/new'] },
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
    server.use(http.get('*/api/backend/auth/me', () => HttpResponse.json(user)));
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
    expect(router.state.location.search).toBe('?next=%2Fproducts%2Fnew');
  });
});
