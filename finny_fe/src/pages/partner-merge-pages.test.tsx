import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EPartnerMergeSuggestionStatus,
  EPermissionAction,
} from '@finny/shared';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';

import { APP_NAME } from '@/constants';
import { RequireAuth } from '@/features/auth';
import {
  partnerMergeSuggestionRejectedFixture,
  renderWithProviders,
  server,
  sessionUserFixture,
  toMergeSuggestionSummary,
} from '@/test-utils';

import { PartnerMergeSuggestionPage } from './partner-merge-suggestion-page';
import { PartnerMergeSuggestionsPage } from './partner-merge-suggestions-page';
import { PartnerPagesLayout } from './partner-pages-layout';

/** The list of the suggestions, then the page of one of them. */
const MERGE_PAGE_PATHS = [
  '/catalogs/partners/merge-suggestions',
  '/catalogs/partners/merge-suggestions/pms-1',
];
const FORBIDDEN = 'You do not have permission to do this. Contact your administrator';

/**
 * The merge pages on the paths the router gives them, inside the layout of the directory that
 * checks FIN-03 View. What they write to the search params stays, as in a browser.
 */
const renderAt = (route: string, searchParams?: string) =>
  renderWithProviders(
    <Routes>
      <Route element={<RequireAuth />}>
        <Route index element={<p>home</p>} />
        <Route element={<PartnerPagesLayout />} path="catalogs/partners">
          <Route element={<PartnerMergeSuggestionsPage />} path="merge-suggestions" />
          <Route element={<PartnerMergeSuggestionPage />} path="merge-suggestions/:suggestionId" />
        </Route>
      </Route>
    </Routes>,
    { route, searchParams, hasUrlMemory: true },
  );

/** The MSW session user holds no permission; a test that needs one signs in again with it. */
const beSignedIn = (permissions: string[]): void => {
  server.use(
    http.get('*/api/backend/auth/me', () =>
      HttpResponse.json({ ...sessionUserFixture, permissions }),
    ),
  );
};

/** The paths of the merge suggestions the pages read. The reads go on to the default answers. */
const recordSuggestionReads = (): string[] => {
  const paths: string[] = [];
  const record = ({ request }: { request: Request }): void => {
    paths.push(new URL(request.url).pathname);
  };
  server.use(
    http.get('*/partner-merge-suggestions', record),
    http.get('*/partner-merge-suggestions/:id', record),
  );
  return paths;
};

/** The bodies of the screen checks, which the server refuses as it logs them (FIN-01 NFR 11). */
const recordScreenChecks = (): unknown[] => {
  const bodies: unknown[] = [];
  server.use(
    http.post('*/api/backend/access/screen-checks', async ({ request }) => {
      bodies.push(await request.json());
      return HttpResponse.json({ code: EApiErrorCode.PermissionDenied }, { status: 403 });
    }),
  );
  return bodies;
};

/** The tab is named after the list, by one title. */
const expectTabOfTheList = (): void => {
  expect(document.title).toBe(`Merge suggestions | ${APP_NAME}`);
  expect(document.head.querySelectorAll('title')).toHaveLength(1);
};

// Both pages are for whoever holds FIN-03 View; a test of anyone else signs in again.
beforeEach(() => {
  beSignedIn([composePermissionCode(EAuditModule.Fin03, EPermissionAction.View)]);
});

describe('PartnerMergeSuggestionsPage', () => {
  it.each(['?status=REJECTED', '?status=MERGED', '?status=all'])(
    'says that the list at "%s" is sorted the other way (UC 4.1 step 7)',
    async (searchParams) => {
      renderAt('/catalogs/partners/merge-suggestions', searchParams);

      expect(await screen.findByText('Newest first')).toBeInTheDocument();
      expect(screen.queryByText('Oldest first')).not.toBeInTheDocument();
    },
  );

  it('shows its title, how it is sorted and the way back to the partner list', async () => {
    renderAt('/catalogs/partners/merge-suggestions');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Merge suggestions' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Oldest first')).toBeInTheDocument();
    expect(
      screen.getByRole('searchbox', { name: 'Search by partner code or name' }),
    ).toBeInTheDocument();
    const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(within(breadcrumb).getByRole('link', { name: 'Partner directory' })).toHaveAttribute(
      'href',
      '/catalogs/partners',
    );
    expect(within(breadcrumb).getByText('Merge suggestions')).toHaveAttribute(
      'aria-current',
      'page',
    );
    await waitFor(() => expect(document.title).toContain('Merge suggestions'));
  });

  it('lists the suggestions waiting, under a status filter', async () => {
    renderAt('/catalogs/partners/merge-suggestions');

    expect(await screen.findByRole('combobox', { name: 'Status' })).toHaveTextContent('Pending');
    expect(
      await screen.findByRole('heading', { level: 2, name: '3 suggestions' }),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole('table')).getByRole('link', { name: 'DT00131 Cty Minh An' }),
    ).toHaveAttribute('href', '/catalogs/partners/merge-suggestions/pms-1');
  });

  it('keeps the filter working while the list cannot be read, with the request id to quote', async () => {
    // The suggestions waiting cannot be read; the rejected ones can.
    const statuses: (string | null)[] = [];
    server.use(
      http.get('*/partner-merge-suggestions', ({ request }) => {
        const status = new URL(request.url).searchParams.get('status');
        statuses.push(status);
        if (status === EPartnerMergeSuggestionStatus.Pending) {
          return HttpResponse.json(
            { code: EApiErrorCode.Internal, message: 'boom', requestId: 'req-7' },
            { status: 500 },
          );
        }
        return HttpResponse.json({
          items: [toMergeSuggestionSummary(partnerMergeSuggestionRejectedFixture)],
          meta: { page: 1, limit: 50, total: 1, totalPages: 1 },
        });
      }),
    );
    renderAt('/catalogs/partners/merge-suggestions');

    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong');
    expect(screen.getByText('Request ID: req-7')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('combobox', { name: 'Status' }));
    await userEvent.click(screen.getByRole('option', { name: 'Rejected' }));

    expect(
      await screen.findByRole('heading', { level: 2, name: '1 suggestion' }),
    ).toBeInTheDocument();
    expect(statuses).toEqual([
      EPartnerMergeSuggestionStatus.Pending,
      EPartnerMergeSuggestionStatus.Rejected,
    ]);
    expect(
      within(screen.getByRole('table')).getByRole('link', { name: 'DT00136 In Hoa Sen' }),
    ).toHaveAttribute('href', '/catalogs/partners/merge-suggestions/pms-5');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('the merge pages, behind the View cell the directory asks for (QT-19 a, FIN-01 NFR 11)', () => {
  it.each(MERGE_PAGE_PATHS)(
    'shows nothing of %s until the session is read, then names the tab by one title',
    async (route) => {
      const session = Promise.withResolvers<undefined>();
      server.use(
        http.get('*/api/backend/auth/me', async () => {
          // Then on to the session of the test, with View.
          await session.promise;
        }),
      );
      const { container } = renderAt(route);

      expect(container).toBeEmptyDOMElement();

      session.resolve(undefined);

      expect(
        await screen.findByRole('heading', { level: 1, name: 'Merge suggestions' }),
      ).toBeInTheDocument();
      expectTabOfTheList();
    },
  );

  it.each(MERGE_PAGE_PATHS)(
    'shows a user without View only that they may not open %s, and has the server log it once',
    async (route) => {
      beSignedIn([]);
      const reads = recordSuggestionReads();
      const checks = recordScreenChecks();
      const { queryClient } = renderAt(route);

      expect(await screen.findByRole('dialog')).toHaveTextContent(FORBIDDEN);
      expect(await screen.findByText('home')).toBeInTheDocument();
      // Nothing of either page: no way back, no heading of its own, no filter, no partner card.
      expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).not.toBeInTheDocument();
      expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument();
      expect(screen.queryByText('Oldest first')).not.toBeInTheDocument();
      expect(screen.queryByRole('combobox', { name: 'Status' })).not.toBeInTheDocument();
      expect(screen.queryByRole('region')).not.toBeInTheDocument();
      // Once the check is answered, nothing more is asked: one rejected access, no suggestion.
      await waitFor(() => expect(checks).toHaveLength(1));
      await waitFor(() => expect(queryClient.isFetching()).toBe(0));
      expect(checks).toEqual([
        { module: EAuditModule.Fin03, action: EPermissionAction.View, path: route },
      ]);
      expect(reads).toEqual([]);

      // Nor again when the tab comes back or the network returns: still one line this visit.
      act(() => {
        window.dispatchEvent(new Event('visibilitychange'));
        window.dispatchEvent(new Event('offline'));
        window.dispatchEvent(new Event('online'));
      });
      await waitFor(() => expect(queryClient.isFetching()).toBe(0));
      expect(checks).toHaveLength(1);
      expect(reads).toEqual([]);
    },
  );

  it.each(MERGE_PAGE_PATHS)(
    'opens %s to a user with View, without a screen check',
    async (route) => {
      const reads = recordSuggestionReads();
      const checks = recordScreenChecks();
      const { queryClient } = renderAt(route);

      expect(
        await screen.findByRole('heading', { level: 1, name: 'Merge suggestions' }),
      ).toBeInTheDocument();
      await waitFor(() => expect(reads).toHaveLength(1));
      await waitFor(() => expect(queryClient.isFetching()).toBe(0));
      expect(checks).toEqual([]);
      expect(screen.queryByRole('heading', { name: FORBIDDEN })).not.toBeInTheDocument();
    },
  );
});
