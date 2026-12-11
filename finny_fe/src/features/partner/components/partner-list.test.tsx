import {
  EApiErrorCode,
  EPartnerSearchMatchField,
  EPartnerStatus,
  EPermissionAction,
} from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { authKeys } from '@/features/auth';
import {
  fin03Cells,
  partnerFixture,
  partnerPageFixture,
  renderWithProviders,
  server,
  signInWith,
} from '@/test-utils';

import { PartnerList } from './partner-list';

import type { IPartnerListItem, IPartnerSearchMatch } from '@finny/shared';

import type { TLocale } from '@/i18n';
import type { IPaginatedResponse } from '@/lib';

const renderList = (searchParams = '', locale: TLocale = 'en') =>
  renderWithProviders(
    <PartnerList
      loading={<p>loading partners</p>}
      renderError={({ onRetry, requestId }) => (
        <button onClick={onRetry} type="button">
          retry {requestId}
        </button>
      )}
    />,
    { searchParams, hasUrlMemory: true, locale },
  );

/** Answers `GET /partners` with `page` and keeps the query of every request. */
const answerPartners = (page: IPaginatedResponse<IPartnerListItem>): URLSearchParams[] => {
  const requests: URLSearchParams[] = [];
  server.use(
    http.get('*/partners', ({ request }) => {
      requests.push(new URL(request.url).searchParams);
      return HttpResponse.json(page);
    }),
  );
  return requests;
};

const emptyPage: IPaginatedResponse<IPartnerListItem> = {
  items: [],
  meta: { page: 1, limit: 50, total: 0, totalPages: 0 },
};

/** 3b: DT00131 was merged into the partner, so a search for its code finds the partner. */
const MERGED_CODE_MATCH: IPartnerSearchMatch = {
  field: EPartnerSearchMatchField.MergedCode,
  value: 'DT00131',
  bankName: null,
};

/** 3c: the partner was DT00126 before a code change. */
const OLD_CODE_MATCH: IPartnerSearchMatch = {
  field: EPartnerSearchMatchField.OldCode,
  value: 'DT00126',
  bankName: null,
};

/** A page of the list holding `items`, all of them. */
const pageOf = (...items: IPartnerListItem[]): IPaginatedResponse<IPartnerListItem> => ({
  items,
  meta: { page: 1, limit: 50, total: items.length, totalPages: 1 },
});

/** The name cell of the table row whose code is `code`: every row here bears the same name. */
const findNameCell = async (code: string): Promise<HTMLElement> => {
  const row = (await screen.findByRole('link', { name: code })).closest('tr');
  expect(row).not.toBeNull();
  const cell = within(row as HTMLElement)
    .getByText(partnerFixture.name)
    .closest('td');
  expect(cell).not.toBeNull();
  return cell as HTMLElement;
};

/** The text of every element in `cell` that matches `pattern`, in the order they show. */
const textsIn = (cell: HTMLElement, pattern: RegExp): (string | null)[] =>
  within(cell)
    .queryAllByText(pattern)
    .map(({ textContent }) => textContent);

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
    expect(
      screen.getByText('Searches code, old code, name, short name, other names and tax code'),
    ).toBeInTheDocument();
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

  it('explains a row the search found by a code it no longer shows (3b, 3c)', async () => {
    answerPartners(
      pageOf(
        { ...partnerFixture, code: 'DT00200', searchMatches: [MERGED_CODE_MATCH, OLD_CODE_MATCH] },
        { ...partnerFixture, id: 'pt-2', code: 'DT00150', searchMatches: [] },
      ),
    );
    renderList('?q=DT001');

    // Under the name, one line per match, in the order the API sends them.
    expect(textsIn(await findNameCell('DT00200'), /this partner$/)).toStrictEqual([
      'DT00131 was merged into this partner',
      'DT00126 is an old code of this partner',
    ]);
    expect(textsIn(await findNameCell('DT00150'), /this partner$/)).toStrictEqual([]);
  });

  it('writes the line of a merged code in the words of UC 4.1 (3b)', async () => {
    answerPartners(
      pageOf({ ...partnerFixture, code: 'DT00200', searchMatches: [MERGED_CODE_MATCH] }),
    );
    renderList('?q=DT00131', 'vi');

    expect(textsIn(await findNameCell('DT00200'), /đối tác này$/)).toStrictEqual([
      'DT00131 đã gộp vào đối tác này',
    ]);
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

    expect(await screen.findByText('No matching partner')).toBeInTheDocument();
    expect(
      screen.getByText('Try other keywords, or ask an accountant to add the partner'),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }));

    await waitFor(() => expect(requests).toHaveLength(2));
    expect(requests[0]?.get('isSupplier')).toBe('true');
    expect(requests[0]?.has('status')).toBe(false);
    expect(requests[1]?.has('q')).toBe(false);
    expect(requests[1]?.has('isSupplier')).toBe(false);
    expect(requests[1]?.get('status')).toBe(EPartnerStatus.Active);
  });

  it('offers whoever may create partners to add one when the search finds none (3a)', async () => {
    signInWith(fin03Cells(EPermissionAction.Create));
    answerPartners(emptyPage);
    renderList('?q=sao+mai', 'vi');

    expect(await screen.findByRole('link', { name: 'Thêm đối tác' })).toHaveAttribute(
      'href',
      '/catalogs/partners/new',
    );
    // "Không tìm thấy đối tác phù hợp. Hãy thử từ khóa khác", on two lines as in design 4.1.
    expect(screen.getByText('Không tìm thấy đối tác phù hợp')).toBeInTheDocument();
    expect(screen.getByText('Hãy thử từ khóa khác')).toBeInTheDocument();
    expect(screen.queryByText(/nhờ kế toán/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Xoá bộ lọc' })).toBeInTheDocument();
  });

  it('tells anyone else to ask an accountant when the search finds none (3a)', async () => {
    signInWith(fin03Cells());
    answerPartners(emptyPage);
    const { queryClient } = renderList('?q=sao+mai', 'vi');

    expect(await screen.findByText('Không tìm thấy đối tác phù hợp')).toBeInTheDocument();
    await waitFor(() =>
      expect(queryClient.getQueryState(authKeys.session)?.status).toBe('success'),
    );
    expect(
      screen.getByText('Hãy thử từ khóa khác, hoặc nhờ kế toán thêm đối tác mới'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Thêm đối tác' })).not.toBeInTheDocument();
  });

  it('keeps its words when only the filters hide every partner', async () => {
    answerPartners(emptyPage);
    renderList('?role=supplier');

    expect(
      await screen.findByText('No partner matches the search and filters'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Clear filters' })).toBeInTheDocument();
    expect(screen.queryByText('No matching partner')).not.toBeInTheDocument();
  });

  it('does not say nothing was found on a page past the last one of a search', async () => {
    answerPartners({ items: [], meta: { page: 3, limit: 50, total: 2, totalPages: 1 } });
    renderList('?q=minh+an&page=3');

    expect(
      await screen.findByText('No partner matches the search and filters'),
    ).toBeInTheDocument();
    expect(screen.queryByText('No matching partner')).not.toBeInTheDocument();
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
