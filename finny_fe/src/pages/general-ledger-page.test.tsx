import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EPermissionAction,
} from '@finny/shared';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  accountLedgerFixture,
  dayInvalidText,
  emptyAccountLedgerFixture,
  expectRefusedPage,
  ledgerExportFileNameFixture,
  makeAccount,
  mindraFixture,
  renderWithProviders,
  retypeDay,
  server,
  signInWith,
} from '@/test-utils';

import { routes } from '../router';
import { GeneralLedgerPage } from './general-ledger-page';

const VIEW = [composePermissionCode(EAuditModule.Fin13, EPermissionAction.View)];
const JANUARY = 'from=2027-01-01&to=2027-01-31';
const PAYABLES = `?account=acc-331&${JANUARY}`;
const REFUSAL = 'Bạn không có quyền xem sổ kế toán tại Mindra. Hãy liên hệ quản trị viên';

const CHART = [
  makeAccount({ id: 'acc-111', code: '111', name: 'Tiền mặt' }),
  makeAccount({ id: 'acc-331', code: '331', name: 'Phải trả cho người bán', tracksPartner: true }),
];

const renderPage = (searchParams = '') =>
  renderWithProviders(<GeneralLedgerPage />, {
    locale: 'vi',
    route: '/ledger/general-ledger',
    searchParams,
    hasUrlMemory: true,
  });

/** How many times a ledger was asked for. */
const countLedgerRequests = (): (() => number) => {
  let count = 0;
  server.events.on('request:start', ({ request }) => {
    if (/\/ledger\/accounts\/[^/]+$/.test(new URL(request.url).pathname)) count += 1;
  });
  return () => count;
};

const rowOf = async (text: string): Promise<HTMLElement> => {
  const cell = await screen.findByText(text, { selector: 'td, td a, td button' });
  const row = cell.closest('tr');
  if (!row) throw new Error(`no row holds "${text}"`);
  return row;
};

const cellsOf = (row: HTMLElement): (string | null)[] =>
  within(row)
    .getAllByRole('cell')
    .map((cell) => cell.textContent);

describe('GeneralLedgerPage', () => {
  beforeAll(() => {
    // jsdom has no layout: the lookup scrolls its active row into view.
    Element.prototype.scrollIntoView = vi.fn();
  });

  beforeEach(() => {
    signInWith(VIEW, mindraFixture);
    server.use(http.get('*/accounts', () => HttpResponse.json(CHART)));
  });

  afterEach(() => {
    vi.restoreAllMocks();
    server.events.removeAllListeners();
  });

  it('opens on the current period and asks for an account before it reads a ledger', async () => {
    const requests = countLedgerRequests();
    renderPage();

    expect(await screen.findByText('Chưa chọn tài khoản')).toBeInTheDocument();
    expect(screen.getByText('Chọn tài khoản để xem sổ.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Sổ cái' })).toBeInTheDocument();
    expect(screen.getByText('Mẫu S03b-DN')).toBeInTheDocument();
    expect(screen.getByText('Pháp nhân: Mindra')).toBeInTheDocument();
    // jsdom is as narrow as a phone: the tabs are a select.
    expect(screen.getByRole('combobox', { name: 'Sổ sách' })).toHaveTextContent('Sổ cái');
    expect(screen.getByRole('textbox', { name: 'Từ ngày' })).toHaveValue('01/01/2027');
    expect(screen.getByRole('textbox', { name: 'Đến ngày' })).toHaveValue('31/01/2027');
    expect(screen.getByRole('button', { name: 'Xuất Excel' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Quay lại' })).not.toBeInTheDocument();
    expect(requests()).toBe(0);
  });

  it('shows the ledger of 331 as design 4.9-02 draws it', async () => {
    renderPage(PAYABLES);

    expect(
      await screen.findByRole('heading', {
        level: 2,
        name: 'Sổ cái tài khoản 331 · Phải trả cho người bán',
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('01/01/2027 – 31/01/2027 · từ đầu kỳ 01/2027 tới cuối kỳ 01/2027'),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: 'Tài khoản' })).toHaveValue(
        '331 · Phải trả cho người bán',
      ),
    );
    expect(screen.getAllByRole('columnheader').map((header) => header.textContent)).toEqual([
      'Ngày hạch toán',
      'Số bút toán, số chứng từ',
      'Diễn giải',
      'Tài khoản đối ứng',
      'Nợ',
      'Có',
      'Số dư',
    ]);
    expect(cellsOf(await rowOf('Số dư đầu kỳ'))).toEqual([
      '',
      '',
      'Số dư đầu kỳ',
      '',
      '',
      '',
      '120.000.000 Có',
    ]);
    expect(cellsOf(await rowOf('Thuê văn phòng tháng 1'))).toEqual([
      '12/01/2027',
      'BT-2027-00002 · PKT-2027-00002',
      'Thuê văn phòng tháng 1',
      '6427, 133',
      '',
      '33.000.000',
      '153.000.000 Có',
    ]);
    // The column cuts a long description: the whole text is in the tooltip of its cell.
    expect(screen.getByTitle('Thuê văn phòng tháng 1')).toHaveTextContent('Thuê văn phòng tháng 1');
    expect(cellsOf(await rowOf('Trả nợ Minh An')).slice(4)).toEqual([
      '25.000.000',
      '',
      '128.000.000 Có',
    ]);
    expect(cellsOf(await rowOf('Cộng phát sinh'))).toEqual([
      '',
      '',
      'Cộng phát sinh',
      '',
      '25.000.000',
      '35.200.000',
      '',
    ]);
    expect(cellsOf(await rowOf('Số dư cuối kỳ')).at(-1)).toBe('130.200.000 Có');
    expect(screen.getByRole('button', { name: 'Xuất Excel' })).toBeEnabled();
  });

  it('leads each row on: its entry, and the sub-ledger of its partner (UC 4.9 bước 3)', async () => {
    renderPage(PAYABLES);
    const rent = within(await rowOf('Thuê văn phòng tháng 1'));

    expect(rent.getByRole('link', { name: 'BT-2027-00002 · PKT-2027-00002' })).toHaveAttribute(
      'href',
      '/ledger/entries/je-2027-00002?line=je-2027-00002-line-1',
    );
    expect(rent.getByRole('link', { name: 'Thuê văn phòng tháng 1' })).toHaveAttribute(
      'href',
      '/ledger/sub-ledger?account=acc-331&partner=pt-150&from=2027-01-01&to=2027-01-31&line=je-2027-00002-line-1',
    );
    // The opening balance is the closing balance of December (1b).
    expect(
      within(await rowOf('Số dư đầu kỳ')).getByRole('link', { name: '120.000.000 Có' }),
    ).toHaveAttribute(
      'href',
      '/ledger/general-ledger?account=acc-331&from=2026-12-01&to=2026-12-31',
    );
    expect(within(await rowOf('Cộng phát sinh')).queryByRole('link')).not.toBeInTheDocument();
  });

  it('names the balances by their last day when the days are not whole periods (design 4.7)', async () => {
    renderPage('?account=acc-111&from=2027-01-10&to=2027-01-24');

    expect(cellsOf(await rowOf('Số dư đến hết 09/01/2027')).at(-1)).toBe('50.000.000 Nợ');
    expect(cellsOf(await rowOf('Số dư đến hết 24/01/2027')).at(-1)).toBe('46.000.000 Nợ');
    expect(cellsOf(await rowOf('Cộng phát sinh')).slice(4, 6)).toEqual(['0', '4.000.000']);
    expect(screen.getByText('10/01/2027 – 24/01/2027')).toBeInTheDocument();
    // A row without a partner opens its entry, as its entry link does: one link is read out.
    const stationery = await screen.findByText('Mua văn phòng phẩm', { selector: 'a' });
    expect(stationery).toHaveAttribute(
      'href',
      '/ledger/entries/je-2027-00005?line=je-2027-00005-line-1',
    );
    expect(stationery).toHaveAttribute('aria-hidden', 'true');
  });

  it('keeps both balances of an account without movements (UC 4.7, 3a)', async () => {
    renderPage(`?account=acc-1122&${JANUARY}`);

    expect(await rowOf('Không có phát sinh trong kỳ')).toBeInTheDocument();
    expect(cellsOf(await rowOf('Cộng phát sinh')).slice(4, 6)).toEqual(['0', '0']);
    expect(cellsOf(await rowOf('Số dư cuối kỳ')).at(-1)).toBe('300.000.000 Nợ');
  });

  it('adds the currency, the amount and the rate of an account that tracks one (UC 4.7 bước 6)', async () => {
    const [paid, revalued, inDong] = accountLedgerFixture.lines;
    if (!paid || !revalued || !inDong) throw new Error('the ledger of 331 has three lines');
    const lines = [
      {
        ...paid,
        foreign: { currencyCode: 'USD', amount: '1300.50', exchangeRate: '25374.855825' },
      },
      { ...revalued, foreign: { currencyCode: 'USD', amount: '0.00', exchangeRate: null } },
      inDong,
    ];
    server.use(
      http.get('*/ledger/accounts/:accountId', () =>
        HttpResponse.json({ ...emptyAccountLedgerFixture, lines, lineCount: lines.length }),
      ),
    );
    renderPage(`?account=acc-1122&${JANUARY}`);

    const cells = cellsOf(await rowOf('Thuê văn phòng tháng 1'));
    expect(screen.getAllByRole('columnheader').map((header) => header.textContent)).toEqual([
      'Ngày hạch toán',
      'Số bút toán, số chứng từ',
      'Diễn giải',
      'Tài khoản đối ứng',
      'Loại tiền',
      'Số tiền nguyên tệ',
      'Tỷ giá',
      'Nợ',
      'Có',
      'Số dư',
    ]);
    expect(cells.slice(3, 8)).toEqual(['6427, 133', 'USD', '1.300,50', '25.374,855825', '']);
    expect(cellsOf(await rowOf('Trả nợ Minh An')).slice(4, 7)).toEqual(['USD', '0,00', '']);
    expect(cellsOf(await rowOf('Phí dịch vụ kế toán tháng 1')).slice(4, 7)).toEqual(['', '', '']);
  });

  it('explains the 0 of the first period instead of leading on (UC 4.9, 1a)', async () => {
    renderPage('?account=acc-111&from=2025-07-01&to=2025-07-31');

    expect(await screen.findByText('01/07/2025 – 31/07/2025 · kỳ đầu tiên')).toBeInTheDocument();
    const opening = await rowOf('Số dư đầu kỳ');
    expect(within(opening).queryByRole('link')).not.toBeInTheDocument();

    await userEvent.hover(within(opening).getByRole('button', { name: '0' }));

    expect(await screen.findByRole('tooltip')).toHaveTextContent(
      'Kỳ đầu tiên, số dư đầu kỳ bằng 0',
    );
  });

  it('refuses days that run backwards and keeps the ledger on screen (UC 4.7, 1c)', async () => {
    renderPage(PAYABLES);
    await rowOf('Số dư cuối kỳ');
    const requests = countLedgerRequests();
    const from = screen.getByRole('textbox', { name: 'Từ ngày' });

    await userEvent.clear(from);
    await userEvent.type(from, '10/02/2027');

    const to = screen.getByRole('textbox', { name: 'Đến ngày' });
    expect(to).toHaveAccessibleDescription(
      'Ngày bắt đầu phải trước hoặc bằng ngày kết thúc. Hãy chọn lại',
    );
    expect(to).toHaveAttribute('aria-invalid', 'true');
    expect(cellsOf(await rowOf('Số dư cuối kỳ')).at(-1)).toBe('130.200.000 Có');
    expect(requests()).toBe(0);
  });

  it('searches the lines, the balances and totals staying those of the ledger (A1)', async () => {
    renderPage(PAYABLES);
    await rowOf('Số dư cuối kỳ');

    await userEvent.type(
      screen.getByRole('searchbox', { name: 'Tìm theo số chứng từ, diễn giải' }),
      'Minh An',
    );

    await waitFor(() =>
      expect(screen.queryByText('Thuê văn phòng tháng 1')).not.toBeInTheDocument(),
    );
    expect(await rowOf('Trả nợ Minh An')).toBeInTheDocument();
    expect(cellsOf(await rowOf('Cộng phát sinh')).slice(4, 6)).toEqual([
      '25.000.000',
      '35.200.000',
    ]);
  });

  it('says when the search keeps no line', async () => {
    renderPage(`${PAYABLES}&q=khong-co`);

    expect(await rowOf('Không tìm thấy kết quả phù hợp')).toBeInTheDocument();
    expect(cellsOf(await rowOf('Số dư cuối kỳ')).at(-1)).toBe('130.200.000 Có');
    expect(screen.getByRole('button', { name: 'In' })).toBeEnabled();
  });

  it('asks for fewer days when they hold too many lines (A2)', async () => {
    renderPage('?account=acc-331&from=2025-07-01&to=2027-01-31');

    expect(await screen.findByText('Khoảng ngày có quá nhiều dòng')).toBeInTheDocument();
    expect(
      screen.getByText('Sổ của khoảng ngày này có hơn 2.000 dòng. Hãy thu hẹp khoảng ngày.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'In' })).toBeDisabled();
  });

  it('says so when the company has no such account', async () => {
    renderPage(`?account=acc-999&${JANUARY}`);

    expect(await screen.findByText('Không tìm thấy tài khoản')).toBeInTheDocument();
  });

  it('says so too when the id of the address is not one an account can have', async () => {
    server.use(
      http.get('*/ledger/accounts/:accountId', () =>
        HttpResponse.json({ code: EApiErrorCode.BadRequest }, { status: 400 }),
      ),
    );
    renderPage(`?account=acc&${JANUARY}`);

    expect(await screen.findByText('Không tìm thấy tài khoản')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Thử lại' })).not.toBeInTheDocument();
  });

  it('opens on the current period when the days of the address are cut short', async () => {
    renderPage('?account=acc-331&from=2027-01-&to=2027-0');

    await rowOf('Số dư đầu kỳ');
    expect(screen.getByLabelText('Từ ngày')).toHaveValue('01/01/2027');
    expect(screen.getByLabelText('Đến ngày')).toHaveValue('31/01/2027');
  });

  it('offers "Quay lại" only on a page a trace opened (chốt 1.1)', async () => {
    const { router } = renderPage(PAYABLES);
    await rowOf('Số dư cuối kỳ');
    expect(screen.queryByRole('button', { name: 'Quay lại' })).not.toBeInTheDocument();

    await act(() => router.navigate('/ledger/general-ledger', { state: { trace: true } }));
    await userEvent.click(await screen.findByRole('button', { name: 'Quay lại' }));

    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Quay lại' })).not.toBeInTheDocument(),
    );
    expect(router.state.historyAction).toBe('POP');
  });

  it('saves the Excel file of the ledger on screen, or says there is no line to export', async () => {
    const saved: string[] = [];
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:ledger');
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function recordClick(
      this: HTMLAnchorElement,
    ) {
      saved.push(this.download);
    });
    const { unmount } = renderPage(PAYABLES);
    await rowOf('Số dư cuối kỳ');
    await userEvent.click(screen.getByRole('button', { name: 'Xuất Excel' }));
    await vi.waitFor(() => expect(saved).toEqual([ledgerExportFileNameFixture]));
    unmount();

    renderPage(`?account=acc-1122&${JANUARY}`);
    await rowOf('Số dư cuối kỳ');
    await userEvent.click(screen.getByRole('button', { name: 'Xuất Excel' }));
    expect(
      await screen.findByText('Không có dòng nào để xuất. Hãy đổi điều kiện lọc'),
    ).toBeInTheDocument();
    expect(saved).toHaveLength(1);
  });

  it('shows the refusal of FIN-13 without the cell, or when the backend refuses', async () => {
    signInWith([], mindraFixture);
    await expectRefusedPage({ routes, route: '/ledger/general-ledger', sentence: REFUSAL });

    signInWith(VIEW, mindraFixture);
    server.use(
      http.get('*/ledger/accounts/:accountId', () => HttpResponse.json({}, { status: 403 })),
    );
    renderPage(PAYABLES);
    expect(await screen.findByText(REFUSAL)).toBeInTheDocument();
  });

  it('FIN-02 US-02 E38 keeps the ledger on a day that does not exist, and says so once the box is left', async () => {
    renderPage(PAYABLES);
    await rowOf('Số dư cuối kỳ');
    const requests = countLedgerRequests();
    const from = screen.getByRole('textbox', { name: 'Từ ngày' });
    await userEvent.clear(from);
    await userEvent.type(from, '31/06/2027');
    expect(screen.queryByText(dayInvalidText('Từ ngày'))).not.toBeInTheDocument();
    await userEvent.tab();

    expect(await screen.findByText(dayInvalidText('Từ ngày'))).toBeInTheDocument();
    expect(from).toHaveValue('31/06/2027');
    expect(from).toHaveAttribute('aria-invalid', 'true');
    expect(from).toHaveAccessibleDescription(dayInvalidText('Từ ngày'));
    expect(cellsOf(await rowOf('Số dư cuối kỳ')).at(-1)).toBe('130.200.000 Có');
    expect(requests()).toBe(0);

    // Two wrong days have a sentence each; a right one takes its own away.
    const to = screen.getByRole('textbox', { name: 'Đến ngày' });
    await retypeDay(to, '31/0');
    expect(await screen.findByText(dayInvalidText('Đến ngày'))).toBeInTheDocument();
    await retypeDay(from, '01/01/2027');
    expect(screen.queryByText(dayInvalidText('Từ ngày'))).not.toBeInTheDocument();
    expect(requests()).toBe(0);
    await retypeDay(to, '15/01/2027');
    await waitFor(() => expect(requests()).toBe(1));
    expect(screen.queryByText(dayInvalidText('Đến ngày'))).not.toBeInTheDocument();
  });
});
