import { EApiErrorCode, EPartnerMergeSuggestionStatus } from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';

import {
  partnerMergeSuggestionRejectedFixture,
  renderWithProviders,
  server,
  toMergeSuggestionSummary,
} from '@/test-utils';

import { PartnerMergeSuggestionsPage } from './partner-merge-suggestions-page';

/**
 * The merge pages on the paths the router gives them. What they write to the search params
 * stays, as in a browser.
 */
const renderAt = (route: string) =>
  renderWithProviders(
    <Routes>
      <Route element={<PartnerMergeSuggestionsPage />} path="catalogs/partners/merge-suggestions" />
    </Routes>,
    { route, hasUrlMemory: true },
  );

describe('PartnerMergeSuggestionsPage', () => {
  it('shows its title, how it is sorted and the way back to the partner list', async () => {
    renderAt('/catalogs/partners/merge-suggestions');

    expect(
      screen.getByRole('heading', { level: 1, name: 'Merge suggestions' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Oldest first')).toBeInTheDocument();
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

    expect(screen.getByRole('combobox', { name: 'Status' })).toHaveTextContent('Pending');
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
