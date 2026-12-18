import { Suspense } from 'react';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { NuqsTestingAdapter } from 'nuqs/adapters/testing';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { I18nProvider } from '@/i18n';
import { ToastProvider } from '@mindra-ui';

import type { RenderResult } from '@testing-library/react';
import type { OnUrlUpdateFunction } from 'nuqs/adapters/testing';
import type { ReactElement } from 'react';

import type { TLocale } from '@/i18n';

interface IRenderOptions {
  locale?: TLocale;
  searchParams?: string;
  /**
   * Keep what the app writes to the search params, as a browser does. Off, they stay
   * `searchParams` and a state the app sets through nuqs falls back to them.
   */
  hasUrlMemory?: boolean;
  /** Told each search string the app writes through nuqs, e.g. `?status=REJECTED`. */
  onUrlUpdate?: OnUrlUpdateFunction;
  /** Location the in-memory router starts at. */
  route?: string;
  /** Shown in place of a page that throws, as the app's router shows `RouteError`. */
  errorElement?: ReactElement;
}

/** `ui` is mounted on every path; navigation is observed through `router.state.location`. */
export const renderWithProviders = (
  ui: ReactElement,
  {
    locale = 'en',
    searchParams = '',
    hasUrlMemory = false,
    onUrlUpdate,
    route = '/',
    errorElement,
  }: IRenderOptions = {},
) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const router = createMemoryRouter([{ path: '*', element: ui, errorElement }], {
    initialEntries: [route],
  });

  const result: RenderResult = render(
    <QueryClientProvider client={queryClient}>
      <I18nProvider locale={locale}>
        <NuqsTestingAdapter
          hasMemory={hasUrlMemory}
          onUrlUpdate={onUrlUpdate}
          searchParams={searchParams}
        >
          <ToastProvider>
            <Suspense fallback={<p>loading</p>}>
              <RouterProvider router={router} />
            </Suspense>
          </ToastProvider>
        </NuqsTestingAdapter>
      </I18nProvider>
    </QueryClientProvider>,
  );

  return Object.assign(result, { queryClient, router });
};
