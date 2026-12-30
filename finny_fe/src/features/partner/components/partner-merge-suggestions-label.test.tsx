import { EPartnerMergeSuggestionStatus } from '@finny/shared';
import { screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';

import { partnerMergeSuggestionPageFixture, renderWithProviders, server } from '@/test-utils';

import { partnerMergeSuggestionKeys } from '../queries';
import { PartnerMergeSuggestionsLabel } from './partner-merge-suggestions-label';

import type { IPartnerMergeSuggestionSummary } from '@finny/shared';

import type { IPaginatedResponse } from '@/lib';

/** Answers the list with `page` and keeps the query of every request. */
const answerSuggestions = (
  page: IPaginatedResponse<IPartnerMergeSuggestionSummary> = partnerMergeSuggestionPageFixture,
): URLSearchParams[] => {
  const requests: URLSearchParams[] = [];
  server.use(
    http.get('*/partner-merge-suggestions', ({ request }) => {
      requests.push(new URL(request.url).searchParams);
      return HttpResponse.json(page);
    }),
  );
  return requests;
};

/** The page the count gets back with `total` suggestions waiting: one row at most, as asked. */
const countPage = (total: number): IPaginatedResponse<IPartnerMergeSuggestionSummary> => ({
  items: partnerMergeSuggestionPageFixture.items.slice(0, Math.min(total, 1)),
  meta: { page: 1, limit: 1, total, totalPages: total },
});

describe('PartnerMergeSuggestionsLabel', () => {
  it('counts the suggestions waiting, asking for one row only (M2)', async () => {
    const requests = answerSuggestions();
    renderWithProviders(<PartnerMergeSuggestionsLabel />);

    expect(await screen.findByText('Merge suggestions (3)')).toBeInTheDocument();
    expect(requests).toHaveLength(1);
    expect(requests[0]?.get('status')).toBe(EPartnerMergeSuggestionStatus.Pending);
    expect(requests[0]?.get('limit')).toBe('1');
  });

  it('writes 0 when no suggestion waits', async () => {
    answerSuggestions(countPage(0));
    renderWithProviders(<PartnerMergeSuggestionsLabel />);

    expect(await screen.findByText('Merge suggestions (0)')).toBeInTheDocument();
  });

  it('writes a large count as the pages write numbers', async () => {
    answerSuggestions(countPage(1234));
    renderWithProviders(<PartnerMergeSuggestionsLabel />, { locale: 'vi' });

    expect(await screen.findByText('Danh sách đề xuất gộp (1.234)')).toBeInTheDocument();
  });

  it('shows the plain title while counting', async () => {
    // The answer waits until the test gives it.
    const answer = Promise.withResolvers<IPaginatedResponse<IPartnerMergeSuggestionSummary>>();
    server.use(
      http.get('*/partner-merge-suggestions', async () => HttpResponse.json(await answer.promise)),
    );
    renderWithProviders(<PartnerMergeSuggestionsLabel />);

    expect(screen.getByText('Merge suggestions')).toBeInTheDocument();
    answer.resolve(partnerMergeSuggestionPageFixture);
    expect(await screen.findByText('Merge suggestions (3)')).toBeInTheDocument();
  });

  it('shows the plain title when the count fails', async () => {
    server.use(
      http.get('*/partner-merge-suggestions', () => HttpResponse.json({}, { status: 500 })),
    );
    const { queryClient } = renderWithProviders(<PartnerMergeSuggestionsLabel />);
    const countStatuses = () =>
      queryClient
        .getQueryCache()
        .findAll({ queryKey: partnerMergeSuggestionKeys.lists() })
        .map(({ state }) => state.status);

    await waitFor(() => expect(countStatuses()).toEqual(['error']));
    expect(screen.getByText('Merge suggestions')).toBeInTheDocument();
  });
});
