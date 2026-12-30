import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  journalEntryListFixtures,
  journalEntryListPageFixture,
  mindraFixture,
  renderWithProviders,
  server,
  signInWith,
} from '@/test-utils';

import { DraftEntries } from './draft-entries';

import type { IJournalEntryListItem } from '@finny/shared';

const LIST_URL = '*/journal-entries';

const answerWith = (items: IJournalEntryListItem[], total = items.length): void => {
  server.use(
    http.get(LIST_URL, () =>
      HttpResponse.json({
        items,
        meta: { ...journalEntryListPageFixture.meta, total, totalPages: Math.ceil(total / 50) },
      }),
    ),
  );
};

const renderDrafts = (searchParams = '') => {
  const onUrlUpdate = vi.fn<(update: { queryString: string }) => void>();
  renderWithProviders(
    <DraftEntries
      forbidden={<p>no access</p>}
      loading={<p>loading rows</p>}
      renderError={({ onRetry, requestId }) => (
        <button onClick={onRetry} type="button">{`retry ${requestId ?? 'none'}`}</button>
      )}
    />,
    { locale: 'vi', searchParams, hasUrlMemory: true, onUrlUpdate },
  );
  const lastUrl = (): string | undefined => onUrlUpdate.mock.lastCall?.[0].queryString;
  return { lastUrl };
};

const cellsOf = (row: HTMLElement | undefined): (string | null)[] =>
  within(row as HTMLElement)
    .getAllByRole('cell')
    .map((cell) => cell.textContent);

describe('DraftEntries', () => {
  beforeEach(() => {
    signInWith([], mindraFixture);
  });

  it('lists the entries that are not on the books with the nine columns of the design (Figma 1475:254875)', async () => {
    renderDrafts('?year=2027');

    const table = await screen.findByRole('table');
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((header) => header.textContent),
    ).toEqual([
      'Số bút toán',
      'Ngày hạch toán',
      'Số chứng từ',
      'Trạng thái',
      'Diễn giải',
      'Người hủy',
      'Thời điểm hủy',
      'Tổng tiền',
      'Lý do hủy',
    ]);

    const rows = within(table).getAllByRole('row');
    expect(rows.slice(1).map((row) => cellsOf(row).slice(0, 2))).toEqual([
      ['Chưa có số', '31/01/2027'],
      ['Chưa có số', '28/01/2027'],
      ['BT-2027-00003', '15/01/2027'],
      ['BT-2027-00007', '26/01/2027'],
    ]);
    expect(cellsOf(rows[3])).toEqual([
      'BT-2027-00003',
      '15/01/2027',
      'PKT-2027-00003',
      'Đã hủy',
      'Chi cá nhân ghi nhầm vào chi phí',
      'Nguyễn Minh Khoa',
      '20/01/2027 09:30',
      '4.000.000',
      'Chi cá nhân ghi nhầm',
    ]);
  });

  it('marks the entry cancelled after an export to MISA held it (UC 4.7, 11b), and no other', async () => {
    answerWith(
      journalEntryListFixtures.map((entry) => ({
        ...entry,
        needsMisaReexport: entry.id === 'je-cancelled-1',
      })),
    );
    renderDrafts('?year=2027');

    const [, ...rows] = within(await screen.findByRole('table')).getAllByRole('row');
    expect(rows.map((row) => cellsOf(row)[3])).toEqual([
      'Nháp',
      'Nháp',
      'Đã hủyCần xuất lại',
      'Đã hủy',
    ]);
  });

  it('writes a draft without the numbers it does not have yet', async () => {
    renderDrafts('?year=2027');

    const rows = within(await screen.findByRole('table')).getAllByRole('row');
    // The system will number this one: the number its form showed stands in.
    expect(cellsOf(rows[2])).toEqual([
      'Chưa có số',
      '28/01/2027',
      'PKT-2027-00015',
      'Nháp',
      'Phí dịch vụ kế toán tháng 1',
      '',
      '',
      '5.500.000',
      '',
    ]);
    expect(cellsOf(rows[1]).slice(0, 3)).toEqual([
      'Chưa có số',
      '31/01/2027',
      'Chưa có số dự kiến',
    ]);
  });

  it('heads the card with the company, the fiscal year and the number of entries', async () => {
    renderDrafts('?year=2027');

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Bút toán nháp và đã hủy · Mindra' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Năm tài chính 2027 · 4 bút toán · không thể hiện trên sổ'),
    ).toBeInTheDocument();
  });

  it('opens an entry from its posting date', async () => {
    renderDrafts('?year=2027');

    expect(await screen.findByRole('link', { name: '15/01/2027' })).toHaveAttribute(
      'href',
      '/ledger/entries/je-cancelled-1',
    );
    expect(screen.getByRole('link', { name: '28/01/2027' })).toHaveAttribute(
      'href',
      '/ledger/entries/je-draft-1',
    );
  });

  it('asks for the fiscal year of the current period when the address names none', async () => {
    const asked = vi.fn<(search: string) => void>();
    server.use(
      http.get(LIST_URL, ({ request }) => {
        asked(new URL(request.url).search);
        return HttpResponse.json(journalEntryListPageFixture);
      }),
    );
    renderDrafts();

    expect(
      await screen.findByText('Năm tài chính 2027 · 4 bút toán · không thể hiện trên sổ'),
    ).toBeInTheDocument();
    expect(Object.fromEntries(new URLSearchParams(asked.mock.lastCall?.[0]))).toEqual({
      page: '1',
      fiscalYear: '2027',
    });
  });

  it('asks for what the address describes', async () => {
    const asked = vi.fn<(search: string) => void>();
    server.use(
      http.get(LIST_URL, ({ request }) => {
        asked(new URL(request.url).search);
        return HttpResponse.json(journalEntryListPageFixture);
      }),
    );
    renderDrafts('?year=2026&q=thuê&page=2');

    await screen.findByRole('table');
    expect(Object.fromEntries(new URLSearchParams(asked.mock.lastCall?.[0]))).toEqual({
      page: '2',
      fiscalYear: '2026',
      q: 'thuê',
    });
  });

  it('E35 asks for the one period and the status the address names (FIN-02 4.4 3b link)', async () => {
    const asked = vi.fn<(search: string) => void>();
    server.use(
      http.get(LIST_URL, ({ request }) => {
        asked(new URL(request.url).search);
        return HttpResponse.json(journalEntryListPageFixture);
      }),
    );
    renderDrafts('?year=2026&period=ap-2026-12&status=DRAFT');

    await screen.findByRole('table');
    expect(Object.fromEntries(new URLSearchParams(asked.mock.lastCall?.[0]))).toEqual({
      page: '1',
      fiscalYear: '2026',
      periodId: 'ap-2026-12',
      status: 'DRAFT',
    });
  });

  it('writes a payroll entry whose details are hidden without its description', async () => {
    const [entry] = journalEntryListFixtures;
    if (!entry) throw new Error('the fixture holds entries');
    answerWith([{ ...entry, description: null, payrollMasked: true }]);
    renderDrafts('?year=2027');

    expect(await screen.findByRole('cell', { name: 'Dòng lương (đã ẩn chi tiết)' })).toBeVisible();
  });

  it('writes the page chosen to the address', async () => {
    const user = userEvent.setup();
    answerWith(journalEntryListFixtures, 120);
    const { lastUrl } = renderDrafts('?year=2027');

    await screen.findByRole('table');
    await user.click(screen.getByRole('button', { name: 'Trang sau' }));

    expect(lastUrl()).toBe('?year=2027&page=2');
  });

  it('says so when the fiscal year holds no such entry', async () => {
    answerWith([]);
    renderDrafts('?year=2026');

    expect(await screen.findByText('Không có bút toán nháp hay đã hủy')).toBeInTheDocument();
    expect(
      screen.getByText('Năm tài chính 2026 không có bút toán nháp hay bút toán đã hủy.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Bỏ lọc' })).not.toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it.each([
    ['the search', 'q=thuê'],
    ['"Kỳ"', 'period=ap-2026-12'],
    ['"Trạng thái"', 'status=CANCELLED'],
    ['all three', 'q=thuê&period=ap-2026-12&status=DRAFT'],
  ])('10a says so when %s keeps nothing, and "Bỏ lọc" leaves only the year', async (_, filters) => {
    const user = userEvent.setup();
    answerWith([]);
    const { lastUrl } = renderDrafts(`?year=2026&${filters}`);

    expect(await screen.findByText('Không tìm thấy kết quả phù hợp')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Bỏ lọc' }));

    expect(lastUrl()).toBe('?year=2026');
  });

  it('gives way to the refusal when the backend refuses the list', async () => {
    server.use(http.get(LIST_URL, () => HttpResponse.json({}, { status: 403 })));
    renderDrafts();

    expect(await screen.findByText('no access')).toBeInTheDocument();
  });

  it('offers to read again when the list cannot be read', async () => {
    const user = userEvent.setup();
    server.use(
      http.get(LIST_URL, () =>
        HttpResponse.json({}, { status: 500, headers: { 'x-request-id': 'req-9' } }),
      ),
    );
    renderDrafts();

    const retry = await screen.findByRole('button', { name: 'retry req-9' });
    answerWith(journalEntryListFixtures);
    await user.click(retry);

    expect(await screen.findByRole('table')).toBeInTheDocument();
  });
});
