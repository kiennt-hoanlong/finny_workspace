import { EApiErrorCode, EPartnerStatus } from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { partnerFixture, partnerPageFixture, renderWithProviders, server } from '@/test-utils';

import { PartnerList } from './partner-list';

import type { IPartner } from '@finny/shared';

import type { IPaginatedResponse } from '@/lib';

const renderList = (searchParams = '') =>
  renderWithProviders(
    <PartnerList
      loading={<p>loading partners</p>}
      renderError={({ onRetry, requestId }) => (
        <button onClick={onRetry} type="button">
          retry {requestId}
        </button>
      )}
    />,
    { searchParams, hasUrlMemory: true },
  );

/** Answers `GET /partners` with `page` and keeps the query of every request. */
const answerPartners = (page: IPaginatedResponse<IPartner>): URLSearchParams[] => {
  const requests: URLSearchParams[] = [];
  server.use(
    http.get('*/partners', ({ request }) => {
      requests.push(new URL(request.url).searchParams);
      return HttpResponse.json(page);
    }),
  );
  return requests;
};

const emptyPage: IPaginatedResponse<IPartner> = {
  items: [],
  meta: { page: 1, limit: 50, total: 0, totalPages: 0 },
};

describe('PartnerList', () => {
  it('shows the partners in use, 50 to a page, with the count and the range', async () => {
    const requests = answerPartners(partnerPageFixture);
    renderList();

    const code = await screen.findByRole('link', { name: partnerFixture.code });
    expect(code).toHaveAttribute('href', `/catalogs/partners/${partnerFixture.id}`);
    const row = code.closest('tr');
    expect(row).not.toBeNull();
    const cells = within(row as HTMLElement);
    expect(cells.getByText(partnerFixture.name)).toBeInTheDocument();
    expect(cells.getByText('0101234567')).toBeInTheDocument();
    expect(cells.getByText('Supplier')).toBeInTheDocument();
    expect(cells.getByText('In use')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '2 partners' })).toBeInTheDocument();
    expect(screen.getByText('1–2 of 2 · 50 rows per page · sorted by code')).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Pages' })).not.toBeInTheDocument();

    expect(requests[0]?.get('status')).toBe(EPartnerStatus.Active);
    expect(requests[0]?.get('limit')).toBe('50');
    expect(requests[0]?.has('q')).toBe(false);
  });

  it('says what the search matched', async () => {
    const requests = answerPartners(partnerPageFixture);
    renderList('?q=minh+an');

    expect(
      await screen.findByRole('heading', { name: '2 partners match "minh an"' }),
    ).toBeInTheDocument();
    expect(requests[0]?.get('q')).toBe('minh an');
  });

  it('says no partner is in use yet when the default view is empty', async () => {
    answerPartners(emptyPage);
    renderList();

    expect(await screen.findByText('No partner in use yet')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Clear filters' })).not.toBeInTheDocument();
    expect(screen.queryByText(/rows per page/)).not.toBeInTheDocument();
  });

  it('offers to clear the search and filters when nothing matches', async () => {
    const requests = answerPartners(emptyPage);
    renderList('?q=zzz&role=supplier&status=all');

    expect(
      await screen.findByText('No partner matches the search and filters'),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }));

    await waitFor(() => expect(requests).toHaveLength(2));
    expect(requests[0]?.get('isSupplier')).toBe('true');
    expect(requests[0]?.has('status')).toBe(false);
    expect(requests[1]?.has('q')).toBe(false);
    expect(requests[1]?.has('isSupplier')).toBe(false);
    expect(requests[1]?.get('status')).toBe(EPartnerStatus.Active);
  });

  it('moves between pages when there is more than one', async () => {
    const requests = answerPartners({
      items: partnerPageFixture.items,
      meta: { page: 1, limit: 50, total: 120, totalPages: 3 },
    });
    renderList();

    const pager = await screen.findByRole('navigation', { name: 'Pages' });
    expect(within(pager).getByText('Page 1 of 3')).toBeInTheDocument();
    expect(within(pager).getByRole('button', { name: 'Previous page' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    expect(screen.getByText('1–50 of 120 · 50 rows per page · sorted by code')).toBeInTheDocument();

    await userEvent.click(within(pager).getByRole('button', { name: 'Next page' }));

    await waitFor(() => expect(requests.at(-1)?.get('page')).toBe('2'));
  });

  it('hands the request id to the error state and loads again on retry', async () => {
    let calls = 0;
    server.use(
      http.get('*/partners', () => {
        calls += 1;
        if (calls === 1) {
          return HttpResponse.json(
            { code: EApiErrorCode.Internal, message: 'boom', requestId: 'req-42' },
            { status: 500 },
          );
        }
        return HttpResponse.json(partnerPageFixture);
      }),
    );
    renderList();

    await userEvent.click(await screen.findByRole('button', { name: 'retry req-42' }));

    expect(await screen.findByRole('link', { name: partnerFixture.code })).toBeInTheDocument();
  });
});
