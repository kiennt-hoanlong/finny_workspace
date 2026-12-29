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
    expect(cells.getByText('Manual entry')).toBeInTheDocument();
    expect(cells.getByText('In use')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '2 partners' })).toBeInTheDocument();
    expect(
      screen.getByText('Searches code, old code, name, short name, other names and tax code'),
    ).toBeInTheDocument();
    expect(screen.getByText('1–2 of 2 · 50 rows per page · sorted by code')).toBeInTheDocument();
    // One page: first and last at once, so both buttons are held, without a word (step 1).
    const pager = within(screen.getByRole('navigation', { name: 'Pages' }));
    expect(pager.getByRole('button', { name: 'Previous page' })).toHaveAttribute('aria-disabled');
    expect(pager.getByRole('button', { name: 'Next page' })).toHaveAttribute('aria-disabled');
    expect(pager.getByRole('textbox', { name: 'Page number' })).toHaveValue('1');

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
    expect(screen.queryByText('No matching results')).not.toBeInTheDocument();
    expect(screen.queryByText(/rows per page/)).not.toBeInTheDocument();
  });

  it.each(['?q=zzz', '?role=supplier', '?status=all&source=EXCEL', '?group=pg-1'])(
    'says that nothing matches when %s hides every partner (3a)',
    async (searchParams) => {
      answerPartners(emptyPage);
      renderList(searchParams);

      expect(await screen.findByText('No matching results')).toBeInTheDocument();
      expect(screen.queryByText('No partner in use yet')).not.toBeInTheDocument();
    },
  );

  it('offers whoever may create partners to add one when nothing matches (3a)', async () => {
    signInWith(fin03Cells(EPermissionAction.Create));
    answerPartners(emptyPage);
    renderList('?q=sao+mai', 'vi');

    expect(await screen.findByRole('link', { name: 'Thêm đối tác' })).toHaveAttribute(
      'href',
      '/catalogs/partners/new',
    );
    expect(screen.getByText('Không tìm thấy kết quả phù hợp')).toBeInTheDocument();
  });

  it('tells anyone else the same, and offers nothing (3a)', async () => {
    signInWith(fin03Cells());
    answerPartners(emptyPage);
    const { queryClient } = renderList('?q=sao+mai', 'vi');

    const sentence = await screen.findByText('Không tìm thấy kết quả phù hợp');
    await waitFor(() =>
      expect(queryClient.getQueryState(authKeys.session)?.status).toBe('success'),
    );
    expect(sentence.parentElement).toHaveTextContent(/^Không tìm thấy kết quả phù hợp$/);
    expect(screen.queryByRole('link', { name: 'Thêm đối tác' })).not.toBeInTheDocument();
  });

  it('leads from a page past the last one to the last page, and says nothing of an empty list', async () => {
    const requests: (string | null)[] = [];
    server.use(
      http.get('*/partners', ({ request }) => {
        const page = new URL(request.url).searchParams.get('page');
        requests.push(page);
        const meta = { page: Number(page), limit: 50, total: 52, totalPages: 2 };
        return HttpResponse.json({ items: page === '2' ? partnerPageFixture.items : [], meta });
      }),
    );
    renderList('?q=minh+an&page=4');
    await waitFor(() => expect(requests).toEqual(['4', '2']));
    expect(screen.queryByText('No matching results')).not.toBeInTheDocument();

    expect(await screen.findByRole('link', { name: partnerFixture.code })).toBeInTheDocument();
    expect(screen.getByText('Page 2 of 2')).toBeInTheDocument();
  });

  it('sorts by the code or the name, up, then down, from page one; by nothing else (step 1)', async () => {
    const requests = answerPartners({
      items: partnerPageFixture.items,
      meta: { page: 2, limit: 50, total: 120, totalPages: 3 },
    });
    renderList('?q=minh+an&page=2');
    const table = within(await screen.findByRole('table'));
    const press = (column: string) => userEvent.click(table.getByRole('button', { name: column }));
    /** What the last request asks for, and how the two headers and the footer tell the order. */
    const expectOrder = async (
      asked: Record<'sort' | 'direction' | 'page', string>,
      headers: Record<'Code' | 'Name', string | null>,
      footer: RegExp,
    ): Promise<void> => {
      await waitFor(() =>
        expect(Object.fromEntries(requests.at(-1) ?? [])).toMatchObject({ q: 'minh an', ...asked }),
      );
      Object.entries(headers).forEach(([name, sorted]) => {
        expect(table.getByRole('columnheader', { name }).getAttribute('aria-sort')).toBe(sorted);
      });
      expect(screen.getByText(footer)).toBeInTheDocument();
    };
    await expectOrder(
      { sort: 'code', direction: 'asc', page: '2' },
      { Code: 'ascending', Name: null },
      /sorted by code$/,
    );
    expect(table.getAllByRole('button').map(({ textContent }) => textContent)).toEqual([
      'Code',
      'Name',
    ]);

    await press('Name');
    await expectOrder(
      { sort: 'name', direction: 'asc', page: '1' },
      { Code: null, Name: 'ascending' },
      /sorted by name$/,
    );
    await press('Name');
    await expectOrder(
      { sort: 'name', direction: 'desc', page: '1' },
      { Code: null, Name: 'descending' },
      /sorted by name, descending$/,
    );
    await press('Code');
    await expectOrder(
      { sort: 'code', direction: 'asc', page: '1' },
      { Code: 'ascending', Name: null },
      /sorted by code$/,
    );
    await press('Code');
    await expectOrder(
      { sort: 'code', direction: 'desc', page: '1' },
      { Code: 'descending', Name: null },
      /sorted by code, descending$/,
    );
  });

  it('lists the merged partners with the partner each was merged into (4a)', async () => {
    const mergedInto = { id: 'pt-125', code: 'DT00125', name: 'Công ty TNHH Vật tư Minh An' };
    answerPartners(pageOf({ ...partnerFixture, code: 'DT00131', mergedInto, searchMatches: [] }));
    renderList('?status=MERGED', 'vi');

    const table = within(await screen.findByRole('table'));
    expect(table.getAllByRole('columnheader').map(({ textContent }) => textContent)).toEqual([
      'Mã',
      'Tên',
      'Mã số thuế',
      'Tư cách',
      'Nguồn tạo',
      'Đối tác giữ lại',
      'Trạng thái',
    ]);
    expect(
      table.getByRole('link', { name: 'DT00125 Công ty TNHH Vật tư Minh An' }),
    ).toHaveAttribute('href', '/catalogs/partners/pt-125');
    expect(screen.getByText('Đối tác Đã gộp không chọn được trên chứng từ')).toBeInTheDocument();
    expect(screen.queryByText(/^Tìm trong mã/)).not.toBeInTheDocument();
  });

  it('shows the phone, not the partner kept, in any other list', async () => {
    answerPartners(pageOf({ ...partnerFixture, phone: '0243 123 4567', searchMatches: [] }));
    renderList('?status=all', 'vi');

    const table = within(await screen.findByRole('table'));
    expect(table.getAllByRole('columnheader').map(({ textContent }) => textContent)).toEqual([
      'Mã',
      'Tên',
      'Mã số thuế',
      'Tư cách',
      'Điện thoại',
      'Nguồn tạo',
      'Trạng thái',
    ]);
    expect(table.getByText('0243 123 4567')).toBeInTheDocument();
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

  it('goes to the page typed in the page box (step 1)', async () => {
    const requests = answerPartners({
      items: partnerPageFixture.items,
      meta: { page: 1, limit: 50, total: 120, totalPages: 3 },
    });
    renderList();
    const box = await screen.findByRole('textbox', { name: 'Page number' });

    await userEvent.clear(box);
    await userEvent.type(box, '3{Enter}');

    await waitFor(() => expect(requests.at(-1)?.get('page')).toBe('3'));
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
