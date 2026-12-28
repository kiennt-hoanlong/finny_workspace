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

import { authKeys, useSwitchCompanyMutation } from '@/features/auth';
import { mindraFixture, renderWithProviders, server, sessionUserFixture } from '@/test-utils';

import { PermissionGate } from './permission-gate';

const { Fin03 } = EAuditModule;
const { View, Create } = EPermissionAction;

const renderGate = (permissions: string[], isOpenWithoutCell?: boolean) => {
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
    <PermissionGate action={Create} isOpenWithoutCell={isOpenWithoutCell} module={Fin03}>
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
              <PermissionGate action={Create} module={Fin03}>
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
    expect(checks).toEqual([]);
  });

  it('opens a page something else than the cell lets the user into, and tells the server nothing (US-06 H41)', async () => {
    const { checks, queryClient } = renderGate([], true);

    expect(await screen.findByText('partner form')).toBeInTheDocument();
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(checks).toEqual([]);
  });

  it.each([
    ['stays open to someone let in without the cell (US-06 H41)', true, 'the list'],
    ['closes for someone let in by the cell', false, 'home'],
  ])(
    'when this visit was refused a read at the company another tab moved to, %s',
    async (_what, isOpenWithoutCell, shown) => {
      server.use(
        http.get('*/api/backend/auth/me', () =>
          HttpResponse.json({
            ...sessionUserFixture,
            permissions: [composePermissionCode(Fin03, View)],
          }),
        ),
      );
      const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
      const router = createMemoryRouter(
        [
          { path: '/', element: <p>home</p> },
          {
            path: '/list',
            element: (
              <PermissionGate action={View} isOpenWithoutCell={isOpenWithoutCell} module={Fin03}>
                <p>the list</p>
              </PermissionGate>
            ),
          },
        ],
        { initialEntries: ['/list'] },
      );
      render(
        <QueryClientProvider client={queryClient}>
          <RouterProvider router={router} />
        </QueryClientProvider>,
      );
      await screen.findByText('the list');

      act(() => {
        queryClient.setQueryData(authKeys.lostVisit, {
          visit: router.state.location.key,
          permissions: [],
        });
      });
      // The change is told to the page on the next tick.
      await act(
        async () =>
          new Promise((resolve) => {
            setTimeout(resolve, 0);
          }),
      );

      expect(await screen.findByText(shown)).toBeInTheDocument();
    },
  );

  it('leads to the home page, and has the server log it once (FIN-01 NFR 11)', async () => {
    const { checks } = renderGatedPage([composePermissionCode(Fin03, View)]);

    expect(await screen.findByText('home')).toBeInTheDocument();
    await waitFor(() => {
      expect(checks).toEqual([{ module: Fin03, action: Create, path: '/partners/new' }]);
    });
    expect(screen.queryByText('partner form')).not.toBeInTheDocument();
  });

  it('asks once a visit, however often the window comes back or the network returns', async () => {
    const { checks, queryClient } = renderGatedPage([composePermissionCode(Fin03, View)]);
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
