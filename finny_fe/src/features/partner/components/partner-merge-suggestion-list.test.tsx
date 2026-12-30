import {
  EApiErrorCode,
  EPartnerDuplicateSignal,
  EPartnerMergeSuggestionOrigin,
  EPartnerMergeSuggestionStatus,
} from '@finny/shared';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  partnerMergeSuggestionBlockedFixture,
  partnerMergeSuggestionFixture,
  partnerMergeSuggestionMergedFixture,
  partnerMergeSuggestionPageFixture,
  partnerMergeSuggestionRejectedFixture,
  renderWithProviders,
  server,
  toMergeSuggestionSummary,
} from '@/test-utils';

import { PartnerMergeSuggestionList } from './partner-merge-suggestion-list';
import { PartnerMergeSuggestionToolbar } from './partner-merge-suggestion-toolbar';

import type { IPaginationMeta, IPartnerMergeSuggestionSummary } from '@finny/shared';

import type { TLocale } from '@/i18n';
import type { IPaginatedResponse } from '@/lib';

type TSuggestionPage = IPaginatedResponse<IPartnerMergeSuggestionSummary>;

/** One page of `items`, 50 rows to a page as the list asks for. */
const pageOf = (
  items: IPartnerMergeSuggestionSummary[],
  meta: Partial<IPaginationMeta> = {},
): TSuggestionPage => ({
  items,
  meta: { page: 1, limit: 50, total: items.length, totalPages: 1, ...meta },
});

/** The three suggestions waiting of the fixture page, whose meta says 20 to a page. */
const waitingPage = pageOf(partnerMergeSuggestionPageFixture.items);

const emptyPage = pageOf([], { totalPages: 0 });

/** Answers the list with `page` and keeps the query of every request. */
const answerSuggestions = (page: TSuggestionPage): URLSearchParams[] => {
  const requests: URLSearchParams[] = [];
  server.use(
    http.get('*/partner-merge-suggestions', ({ request }) => {
      requests.push(new URL(request.url).searchParams);
      return HttpResponse.json(page);
    }),
  );
  return requests;
};

/** The toolbar writes the URL, kept in `urls`; the list shows what it asks the API for. */
const renderSuggestions = ({
  searchParams = '',
  locale,
}: { searchParams?: string; locale?: TLocale } = {}) => {
  const urls: string[] = [];
  const result = renderWithProviders(
    <>
      <PartnerMergeSuggestionToolbar />
      <PartnerMergeSuggestionList
        loading={<p>loading suggestions</p>}
        renderError={({ onRetry, requestId }) => (
          <button onClick={onRetry} type="button">
            retry {requestId}
          </button>
        )}
      />
    </>,
    {
      searchParams,
      locale,
      hasUrlMemory: true,
      onUrlUpdate: ({ queryString }) => {
        urls.push(queryString);
      },
    },
  );
  return Object.assign(result, { urls });
};

const chooseStatus = async (status: string): Promise<void> => {
  await userEvent.click(screen.getByRole('combobox', { name: 'Status' }));
  await userEvent.click(screen.getByRole('option', { name: status }));
};

/** The row of the table that holds `text`. jsdom applies no CSS: the phone list is there too. */
const getRow = (text: string): HTMLElement => {
  const row = within(screen.getByRole('table')).getByText(text).closest('tr');
  if (!row) throw new Error(`No row holds "${text}"`);
  return row;
};

const getCellTexts = (row: HTMLElement): (string | null)[] =>
  within(row)
    .getAllByRole('cell')
    .map((cell) => cell.textContent);

describe('PartnerMergeSuggestionList', () => {
  it('shows the suggestions waiting, 50 to a page', async () => {
    const requests = answerSuggestions(waitingPage);
    renderSuggestions();

    expect(await screen.findByRole('heading', { name: '3 suggestions' })).toBeInTheDocument();
    expect(requests).toHaveLength(1);
    expect(requests[0]?.get('status')).toBe(EPartnerMergeSuggestionStatus.Pending);
    expect(requests[0]?.get('limit')).toBe('50');
    expect(requests[0]?.get('page')).toBe('1');

    const table = screen.getByRole('table');
    expect(within(table).getByRole('link', { name: 'DT00131 Cty Minh An' })).toHaveAttribute(
      'href',
      '/catalogs/partners/merge-suggestions/pms-1',
    );
    expect(getCellTexts(getRow('DT00131 Cty Minh An'))).toEqual([
      'DT00131 Cty Minh An',
      'DT00125 Công ty TNHH Vật tư Minh An',
      'Same tax code, Similar name',
      'Added despite a duplicate hint',
      'Lê Minh Châu',
      '05/01/2027',
      'Pending',
    ]);
    const suggestedByUser = within(getRow('DT00136 In Hoa Sen'));
    expect(suggestedByUser.getByText('Demo User')).toBeInTheDocument();
    expect(suggestedByUser.getByText('A user clicked Suggest merge')).toBeInTheDocument();
    expect(suggestedByUser.getByText('12/01/2027')).toBeInTheDocument();
    expect(
      screen.getByText('Only accountants and chief accountants see the confirm button'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Origin is one of three: system scan, a user clicked Suggest merge, added despite a duplicate hint.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Pages' })).not.toBeInTheDocument();
  });

  it('writes a row as design 4.9 draws it', async () => {
    answerSuggestions(
      pageOf([
        {
          ...toMergeSuggestionSummary(partnerMergeSuggestionFixture),
          signals: [EPartnerDuplicateSignal.TaxCode],
          origin: EPartnerMergeSuggestionOrigin.UserSuggested,
          createdAt: '2027-01-12T03:00:00.000Z',
        },
      ]),
    );
    renderSuggestions({ locale: 'vi' });

    expect(await screen.findByRole('heading', { name: '1 đề xuất' })).toBeInTheDocument();
    const table = screen.getByRole('table');
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((header) => header.textContent),
    ).toEqual([
      'Đối tác thứ nhất',
      'Đối tác thứ hai',
      'Căn cứ',
      'Cách sinh',
      'Người tạo',
      'Ngày tạo',
      'Trạng thái',
    ]);
    const row = getRow('Lê Minh Châu');
    expect(getCellTexts(row)).toEqual([
      'DT00131 Cty Minh An',
      'DT00125 Công ty TNHH Vật tư Minh An',
      'Trùng mã số thuế',
      'Người dùng bấm Đề xuất gộp',
      'Lê Minh Châu',
      '12/01/2027',
      'Chờ xác nhận',
    ]);
    // The design cuts long text short: in the two partners, the basis and the origin, the whole
    // of it is one hover away.
    expect(
      within(row)
        .getAllByRole('cell')
        .slice(0, 4)
        .map((cell) => cell.getAttribute('title')),
    ).toEqual([
      'DT00131 Cty Minh An',
      'DT00125 Công ty TNHH Vật tư Minh An',
      'Trùng mã số thuế',
      'Người dùng bấm Đề xuất gộp',
    ]);
    expect(screen.getByText('Chỉ Kế toán, Kế toán trưởng thấy nút xác nhận')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Cách sinh là một trong ba: hệ thống tự rà, người dùng bấm Đề xuất gộp, thêm đối tác mới dù có gợi ý trùng.',
      ),
    ).toBeInTheDocument();
  });

  it('says that a pair is one company of the group, and leaves the basis of a pair without a signal blank (UC 4.9 step 1)', async () => {
    const suggestion = {
      ...toMergeSuggestionSummary(partnerMergeSuggestionFixture),
      origin: EPartnerMergeSuggestionOrigin.UserSuggested,
    };
    answerSuggestions(
      pageOf([
        {
          ...suggestion,
          signals: [EPartnerDuplicateSignal.TaxCode, EPartnerDuplicateSignal.SimilarName],
          sharesInternalCompany: true,
        },
        {
          ...toMergeSuggestionSummary(partnerMergeSuggestionBlockedFixture),
          origin: EPartnerMergeSuggestionOrigin.UserSuggested,
          signals: [],
        },
      ]),
    );
    renderSuggestions({ locale: 'vi' });

    await screen.findByRole('table');
    expect(getCellTexts(getRow('DT00131 Cty Minh An'))[2]).toBe(
      'Mã số thuế (cùng Pháp nhân tương ứng), Tên gần giống',
    );
    expect(getCellTexts(getRow('DT00142 Mindra'))[2]).toBe('');
    // On a phone the day stands alone.
    expect(within(screen.getByRole('list')).getByText('16/01/2027')).toBeInTheDocument();
  });

  it('searches both partners by code or name, from page 1, and keeps the search in the URL', async () => {
    const requests = answerSuggestions(waitingPage);
    const { urls } = renderSuggestions({ searchParams: '?page=2' });
    await screen.findByRole('table');
    const box = screen.getByRole('searchbox', { name: 'Search by partner code or name' });

    await userEvent.type(box, 'minh an');

    await waitFor(() => expect(requests.at(-1)?.get('q')).toBe('minh an'));
    expect(requests.at(-1)?.get('page')).toBe('1');
    expect(requests.at(-1)?.get('status')).toBe(EPartnerMergeSuggestionStatus.Pending);
    expect(new URLSearchParams(urls.at(-1)).get('q')).toBe('minh an');

    // Another status keeps the search.
    await chooseStatus('Rejected');
    await waitFor(() =>
      expect(requests.at(-1)?.get('status')).toBe(EPartnerMergeSuggestionStatus.Rejected),
    );
    expect(requests.at(-1)?.get('q')).toBe('minh an');
  });

  it('names the system as the maker of a suggestion from the scan, on the day in Vietnam', async () => {
    answerSuggestions(pageOf([toMergeSuggestionSummary(partnerMergeSuggestionBlockedFixture)]));
    renderSuggestions();

    await screen.findByRole('table');
    // Made at 17:00 UTC on 15/01, which is already 16/01 in Vietnam.
    expect(getCellTexts(getRow('DT00142 Mindra'))).toEqual([
      'DT00142 Mindra',
      'DT00141 Công ty Mindra',
      'Same tax code, Same name',
      'System scan',
      'System',
      '16/01/2027',
      'Pending',
    ]);
  });

  it('marks a suggestion waiting apart from the decided ones', async () => {
    answerSuggestions(
      pageOf(
        [
          partnerMergeSuggestionFixture,
          partnerMergeSuggestionMergedFixture,
          partnerMergeSuggestionRejectedFixture,
        ].map(toMergeSuggestionSummary),
      ),
    );
    renderSuggestions({ searchParams: '?status=all' });

    const table = await screen.findByRole('table');
    const pending = within(table).getByText('Pending');
    const merged = within(table).getByText('Confirmed');
    const rejected = within(table).getByText('Rejected');
    expect(pending.className).not.toBe(merged.className);
    expect(merged.className).toBe(rejected.className);
  });

  it('lists each suggestion on a phone as its two partners, the basis and the day', async () => {
    answerSuggestions(waitingPage);
    renderSuggestions();

    const list = await screen.findByRole('list');
    const link = within(list).getByRole('link', { name: 'DT00131 Cty Minh An' });
    expect(link).toHaveAttribute('href', '/catalogs/partners/merge-suggestions/pms-1');
    const item = link.closest('li');
    if (!item) throw new Error('The link is not in an item');
    expect(within(item).getByText('DT00125 Công ty TNHH Vật tư Minh An')).toBeInTheDocument();
    expect(within(item).getByText('Same tax code, Similar name · 05/01/2027')).toBeInTheDocument();
    expect(within(item).getByText('Pending')).toBeInTheDocument();
  });

  it('asks for the status chosen and writes it to the URL, but for the default', async () => {
    const requests = answerSuggestions(waitingPage);
    const { urls } = renderSuggestions();
    await screen.findByRole('table');

    await chooseStatus('Rejected');
    await waitFor(() =>
      expect(requests.at(-1)?.get('status')).toBe(EPartnerMergeSuggestionStatus.Rejected),
    );
    expect(urls.at(-1)).toBe('?status=REJECTED');

    await chooseStatus('All');
    await waitFor(() => expect(requests.at(-1)?.has('status')).toBe(false));
    expect(urls.at(-1)).toBe('?status=all');

    await chooseStatus('Pending');
    await waitFor(() => expect(urls.at(-1)).toBe(''));
  });

  it('tells a screen reader how many suggestions the status chosen finds, none included', async () => {
    server.use(
      http.get('*/partner-merge-suggestions', ({ request }) => {
        const status = new URL(request.url).searchParams.get('status');
        const isRejected = status === EPartnerMergeSuggestionStatus.Rejected;
        return HttpResponse.json(isRejected ? emptyPage : waitingPage);
      }),
    );
    renderSuggestions();
    expect(await screen.findByRole('status')).toHaveTextContent('3 suggestions');

    await chooseStatus('Rejected');

    // The focus stays on the filter: the count is said where it changes, in the same heading.
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('0 suggestions'));
    expect(screen.getByRole('heading', { name: '0 suggestions' })).toContainElement(
      screen.getByRole('status'),
    );
  });

  it('goes back to the first page when the status changes', async () => {
    const requests = answerSuggestions(waitingPage);
    const { urls } = renderSuggestions({ searchParams: '?page=2' });
    await screen.findByRole('table');
    expect(requests[0]?.get('page')).toBe('2');

    await chooseStatus('Confirmed');

    await waitFor(() =>
      expect(requests.at(-1)?.get('status')).toBe(EPartnerMergeSuggestionStatus.Merged),
    );
    expect(requests.at(-1)?.get('page')).toBe('1');
    expect(urls.at(-1)).toBe('?status=MERGED');
  });

  it('opens on the status of the URL', async () => {
    const requests = answerSuggestions(
      pageOf([toMergeSuggestionSummary(partnerMergeSuggestionMergedFixture)]),
    );
    renderSuggestions({ searchParams: '?status=MERGED' });

    expect(screen.getByRole('combobox', { name: 'Status' })).toHaveTextContent('Confirmed');
    await screen.findByRole('table');
    expect(requests[0]?.get('status')).toBe(EPartnerMergeSuggestionStatus.Merged);
  });

  it('says no suggestion waits when the default view is empty', async () => {
    answerSuggestions(emptyPage);
    renderSuggestions();

    expect(await screen.findByRole('heading', { name: '0 suggestions' })).toBeInTheDocument();
    expect(screen.getByText('No merge suggestion is waiting for confirmation')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Clear filters' })).not.toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Pages' })).not.toBeInTheDocument();
    expect(screen.queryByText(/^Origin is one of three/)).not.toBeInTheDocument();
  });

  it.each([
    ['', 'Không có đề xuất gộp nào đang chờ xác nhận'],
    ['?q=hoa+sen', 'Không tìm thấy kết quả phù hợp'],
    ['?status=REJECTED', 'Không tìm thấy kết quả phù hợp'],
  ])('is empty at "%s" in the words of the spec: %s', async (searchParams, sentence) => {
    answerSuggestions(emptyPage);
    renderSuggestions({ searchParams, locale: 'vi' });

    expect(await screen.findByText(sentence)).toBeInTheDocument();
  });

  it('offers to clear the filter when nothing matches it', async () => {
    const requests = answerSuggestions(emptyPage);
    const { urls } = renderSuggestions({ searchParams: '?status=REJECTED' });

    expect(await screen.findByText('No matching results')).toBeInTheDocument();
    expect(requests[0]?.get('status')).toBe(EPartnerMergeSuggestionStatus.Rejected);

    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }));

    await waitFor(() =>
      expect(requests.at(-1)?.get('status')).toBe(EPartnerMergeSuggestionStatus.Pending),
    );
    expect(urls.at(-1)).toBe('');
  });

  it('empties the search box too when the filters are cleared', async () => {
    answerSuggestions(emptyPage);
    const { urls } = renderSuggestions({ searchParams: '?q=hoa+sen' });
    const box = screen.getByRole('searchbox', { name: 'Search by partner code or name' });
    expect(box).toHaveValue('hoa sen');

    await userEvent.click(await screen.findByRole('button', { name: 'Clear filters' }));

    await waitFor(() => expect(box).toHaveValue(''));
    expect(urls.at(-1)).toBe('');
  });

  it('leads back from a page past the last one', async () => {
    const requests = answerSuggestions(pageOf([], { page: 4, total: 120, totalPages: 3 }));
    renderSuggestions({ searchParams: '?page=4' });

    expect(await screen.findByText('No matching results')).toBeInTheDocument();
    // The pages show only with rows: the button is the one way back.
    expect(screen.queryByRole('navigation', { name: 'Pages' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }));

    await waitFor(() => expect(requests.at(-1)?.get('page')).toBe('1'));
  });

  it('moves between pages when there is more than one', async () => {
    const requests = answerSuggestions(pageOf(waitingPage.items, { total: 120, totalPages: 3 }));
    const { urls } = renderSuggestions();

    const pager = await screen.findByRole('navigation', { name: 'Pages' });
    expect(within(pager).getByText('Page 1 of 3')).toBeInTheDocument();
    expect(within(pager).getByRole('button', { name: 'Previous page' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );

    await userEvent.click(within(pager).getByRole('button', { name: 'Next page' }));

    await waitFor(() => expect(requests.at(-1)?.get('page')).toBe('2'));
    expect(urls.at(-1)).toBe('?page=2');
  });

  it('keeps the rows shown, marked busy, while the next status loads', async () => {
    // The rejected suggestions wait until the test gives them.
    const rejected = Promise.withResolvers<TSuggestionPage>();
    server.use(
      http.get('*/partner-merge-suggestions', async ({ request }) => {
        const status = new URL(request.url).searchParams.get('status');
        if (status !== EPartnerMergeSuggestionStatus.Rejected) {
          return HttpResponse.json(waitingPage);
        }
        return HttpResponse.json(await rejected.promise);
      }),
    );
    renderSuggestions();
    const card = (await screen.findByRole('heading', { name: '3 suggestions' })).closest(
      '[aria-busy]',
    );
    expect(card).toHaveAttribute('aria-busy', 'false');

    await chooseStatus('Rejected');

    await waitFor(() => expect(card).toHaveAttribute('aria-busy', 'true'));
    expect(screen.queryByText('loading suggestions')).not.toBeInTheDocument();
    expect(getRow('DT00131 Cty Minh An')).toBeInTheDocument();

    rejected.resolve(pageOf([toMergeSuggestionSummary(partnerMergeSuggestionRejectedFixture)]));

    expect(await screen.findByRole('heading', { name: '1 suggestion' })).toBeInTheDocument();
    expect(card).toHaveAttribute('aria-busy', 'false');
  });

  it('does not tell of the next status in the words for the last one, which was empty', async () => {
    // The suggestions waiting wait until the test gives them.
    const waiting = Promise.withResolvers<TSuggestionPage>();
    server.use(
      http.get('*/partner-merge-suggestions', async ({ request }) => {
        const status = new URL(request.url).searchParams.get('status');
        const isWaiting = status === EPartnerMergeSuggestionStatus.Pending;
        return HttpResponse.json(isWaiting ? await waiting.promise : emptyPage);
      }),
    );
    renderSuggestions({ searchParams: '?status=MERGED' });
    expect(await screen.findByText('No matching results')).toBeInTheDocument();

    await chooseStatus('Pending');

    expect(await screen.findByText('loading suggestions')).toBeInTheDocument();
    expect(
      screen.queryByText('No merge suggestion is waiting for confirmation'),
    ).not.toBeInTheDocument();

    waiting.resolve(waitingPage);
    expect(await screen.findByRole('heading', { name: '3 suggestions' })).toBeInTheDocument();
  });

  it('opens the compare page from anywhere on a row', async () => {
    answerSuggestions(waitingPage);
    const { router } = renderSuggestions();
    await screen.findByRole('table');

    await userEvent.click(within(getRow('DT00131 Cty Minh An')).getByText('Lê Minh Châu'));

    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/catalogs/partners/merge-suggestions/pms-1'),
    );
  });

  it('opens the compare page once from the link of a row', async () => {
    answerSuggestions(waitingPage);
    const { router } = renderSuggestions();
    const table = await screen.findByRole('table');

    await userEvent.click(within(table).getByRole('link', { name: 'DT00131 Cty Minh An' }));

    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/catalogs/partners/merge-suggestions/pms-1'),
    );
    // One step back is the page the list was on: the row did not open the page a second time.
    // The step back renders the router again, so it goes inside act.
    await act(async () => {
      await router.navigate(-1);
    });
    expect(router.state.location.pathname).toBe('/');
  });

  it('shows the loading state, then the error with its request id, and loads again on retry', async () => {
    let calls = 0;
    server.use(
      http.get('*/partner-merge-suggestions', () => {
        calls += 1;
        if (calls === 1) {
          return HttpResponse.json(
            { code: EApiErrorCode.Internal, message: 'boom', requestId: 'req-42' },
            { status: 500 },
          );
        }
        return HttpResponse.json(waitingPage);
      }),
    );
    renderSuggestions();

    expect(screen.getByText('loading suggestions')).toBeInTheDocument();
    const retry = await screen.findByRole('button', { name: 'retry req-42' });

    await userEvent.click(retry);

    expect(await screen.findByRole('table')).toBeInTheDocument();
    expect(calls).toBe(2);
  });
});
