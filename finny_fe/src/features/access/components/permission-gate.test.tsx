import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EPermissionAction,
} from '@finny/shared';
import {
  focusManager,
  onlineManager,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { createMemoryRouter, Outlet } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { useSwitchCompanyMutation } from '@/features/auth';
import { mindraFixture, renderWithProviders, server, sessionUserFixture } from '@/test-utils';

import { PermissionGate } from './permission-gate';

const { Fin03 } = EAuditModule;
const { View, Create } = EPermissionAction;

const renderGate = (permissions: string[]) => {
  const checks: unknown[] = [];
  server.use(
    http.get('*/api/backend/auth/me', () =>
      HttpResponse.json({ ...sessionUserFixture, permissions }),
    ),
    http.post('*/api/backend/access/screen-checks', async ({ request }) => {
      checks.push(await request.json());
      return HttpResponse.json({ code: EApiErrorCode.PermissionDenied }, { status: 403 });
    }),
  );
  const { queryClient } = renderWithProviders(
    <PermissionGate action={Create} fallback={<p>refused</p>} module={Fin03}>
      <p>partner form</p>
    </PermissionGate>,
    { locale: 'vi', route: '/partners/new' },
  );
  return { checks, queryClient };
};

const SwitchToMindra = () => {
  const { mutate } = useSwitchCompanyMutation();
  return (
    <button onClick={() => mutate(mindraFixture.id)} type="button">
      switch
    </button>
  );
};

/** The gate on its own page beside a home page, as the app routes them, at Hoàn Long. */
const renderGatedPage = (permissions: string[]) => {
  const checks: unknown[] = [];
  const user = { ...sessionUserFixture, permissions };
  server.use(
    http.get('*/api/backend/auth/me', () => HttpResponse.json(user)),
    http.post('*/api/backend/auth/active-company', () =>
      HttpResponse.json({ ...user, activeCompany: mindraFixture }),
    ),
    http.post('*/api/backend/access/screen-checks', async ({ request }) => {
      checks.push(await request.json());
      return HttpResponse.json({ code: EApiErrorCode.PermissionDenied }, { status: 403 });
    }),
  );
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const router = createMemoryRouter(
    [
      {
        path: '/',
        element: (
          <>
            <SwitchToMindra />
            <Outlet />
          </>
        ),
        children: [
          { index: true, element: <p>home</p> },
          {
            path: 'partners/new',
            element: (
              <PermissionGate action={Create} fallback={<p>refused</p>} module={Fin03}>
                <p>partner form</p>
              </PermissionGate>
            ),
          },
        ],
      },
    ],
    { initialEntries: ['/partners/new'] },
  );
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { checks, queryClient };
};

describe('PermissionGate', () => {
  afterEach(() => {
    focusManager.setFocused(undefined);
    onlineManager.setOnline(true);
  });

  it('opens the page to a user who holds the cell, and tells the server nothing', async () => {
    const { checks } = renderGate([
      composePermissionCode(Fin03, View),
      composePermissionCode(Fin03, Create),
    ]);

    expect(await screen.findByText('partner form')).toBeInTheDocument();
    expect(screen.queryByText('refused')).not.toBeInTheDocument();
    expect(checks).toEqual([]);
  });

  it('shows the fallback in its place, and has the server log it once (FIN-01 NFR 11)', async () => {
    const { checks } = renderGate([composePermissionCode(Fin03, View)]);

    expect(await screen.findByText('refused')).toBeInTheDocument();
    await waitFor(() => {
      expect(checks).toEqual([{ module: Fin03, action: Create, path: '/partners/new' }]);
    });
    expect(screen.queryByText('partner form')).not.toBeInTheDocument();
  });

  it('asks once a visit, however often the window comes back or the network returns', async () => {
    const { checks, queryClient } = renderGate([composePermissionCode(Fin03, View)]);
    await waitFor(() => {
      expect(checks).toHaveLength(1);
      expect(queryClient.isFetching()).toBe(0);
    });

    act(() => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
      onlineManager.setOnline(false);
      onlineManager.setOnline(true);
    });
    await waitFor(() => {
      expect(queryClient.isFetching()).toBe(0);
    });

    expect(checks).toHaveLength(1);
  });

  it('asks nothing more when the company is switched from the refused page (FIN-01 NFR 11)', async () => {
    const { checks, queryClient } = renderGatedPage([composePermissionCode(Fin03, View)]);
    await waitFor(() => {
      expect(checks).toHaveLength(1);
      expect(queryClient.isFetching()).toBe(0);
    });

    await userEvent.click(screen.getByRole('button', { name: 'switch' }));
    expect(await screen.findByText('home')).toBeInTheDocument();
    await waitFor(() => {
      expect(queryClient.isMutating()).toBe(0);
      expect(queryClient.isFetching()).toBe(0);
    });

    expect(checks).toHaveLength(1);
  });
});
