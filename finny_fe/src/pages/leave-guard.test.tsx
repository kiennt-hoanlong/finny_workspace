import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createBrowserRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { sessionOptions } from '@/features/auth';
import { I18nProvider } from '@/i18n';
import { useUnsavedChanges } from '@/lib';
import {
  pressBackTwiceFast,
  refuseConsoleErrors,
  sessionUserFixture,
  settleHistory,
} from '@/test-utils';

import { LeaveGuard } from './leave-guard';

const DirtyForm = () => {
  useUnsavedChanges(true);
  return <p>typed</p>;
};

/** The history of a real window: `/one`, `/two`, then the form. */
const openFormInBrowser = async () => {
  window.history.replaceState(null, '', '/one');
  const router = createBrowserRouter([
    {
      element: <LeaveGuard />,
      children: [
        { path: '/form', element: <DirtyForm /> },
        { path: '*', element: <p>another page</p> },
      ],
    },
  ]);
  const queryClient = new QueryClient();
  queryClient.setQueryData(sessionOptions.queryKey, sessionUserFixture);
  render(
    <QueryClientProvider client={queryClient}>
      <I18nProvider locale="vi">
        <RouterProvider router={router} />
      </I18nProvider>
    </QueryClientProvider>,
  );
  await act(async () => router.navigate('/two'));
  await act(async () => router.navigate('/form'));
  return router;
};

refuseConsoleErrors();

describe('LeaveGuard, in the history of the browser (US-01 E40)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.history.replaceState(null, '', '/');
  });

  it('"Ở lại" after two fast Backs has the address of the page shown, and Back asks again', async () => {
    const router = await openFormInBrowser();
    await pressBackTwiceFast();
    expect(window.location.pathname).not.toBe('/form');

    await userEvent.click(screen.getByRole('button', { name: 'Ở lại' }));

    await waitFor(() => expect(window.location.pathname).toBe('/form'));
    await settleHistory();
    expect(screen.getByText('typed')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    window.history.back();
    expect(await screen.findByRole('button', { name: 'Vẫn rời đi' })).toBeInTheDocument();
    router.dispose();
  });

  it('"Vẫn rời đi" after two fast Backs shows the page of the address', async () => {
    const router = await openFormInBrowser();
    await pressBackTwiceFast();

    expect(window.location.pathname).toBe('/one');
    await userEvent.click(screen.getByRole('button', { name: 'Vẫn rời đi' }));

    expect(await screen.findByText('another page')).toBeInTheDocument();
    await settleHistory();
    expect(router.state.location.pathname).toBe('/one');
    expect(window.location.pathname).toBe('/one');
    router.dispose();
  });
});
