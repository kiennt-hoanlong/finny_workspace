import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { I18nProvider } from '@/i18n';
import { ToastProvider } from '@mindra-ui';

import { stubModalDialogs } from './dialog';

import type { RouteObject } from 'react-router';

interface IRefusedPage {
  /** The route table of the app: the test passes it, test-utils import no page. */
  routes: RouteObject[];
  route: string;
  sentence: string;
}

/**
 * Opens `route` in the whole app as the user signed in, and expects the page to be refused: the
 * home page, under a dialog that says `sentence` (FIN-01 mục 6 dòng 11). The session, and what the
 * test counts, are set up by the test.
 */
export const expectRefusedPage = async ({
  routes,
  route,
  sentence,
}: IRefusedPage): Promise<void> => {
  stubModalDialogs();
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const router = createMemoryRouter(routes, { initialEntries: [route] });
  const { unmount } = render(
    <QueryClientProvider client={queryClient}>
      <I18nProvider locale="vi">
        <ToastProvider>
          <RouterProvider router={router} />
        </ToastProvider>
      </I18nProvider>
    </QueryClientProvider>,
  );
  expect(await screen.findByRole('dialog')).toHaveTextContent(sentence);
  await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  await waitFor(() => expect(queryClient.isFetching()).toBe(0));
  unmount();
};
