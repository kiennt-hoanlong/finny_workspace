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
  expectRefusedPage,
  ledgerIntegrityIncidentFixture,
  makeAccount,
  mindraFixture,
  partyBalancesExportFileNameFixture,
  partyBalancesFixture,
  renderWithProviders,
  server,
  signInWith,
} from '@/test-utils';

import { routes } from '../router';
import { PartyBalancesPage } from './party-balances-page';

const VIEW = [composePermissionCode(EAuditModule.Fin13, EPermissionAction.View)];
const TABLE_URL = '*/ledger/party-balances';
const JANUARY = 'fromPeriod=ap-2027-01&toPeriod=ap-2027-01';
const REFUSAL = 'Bạn không có quyền xem sổ kế toán tại Mindra. Hãy liên hệ quản trị viên';

const chartAccount = (code: string, name: string, tracksPartner = true) =>
  makeAccount({ id: `acc-${code}`, code, name, tracksPartner });

const CHART = [
  chartAccount('131', 'Phải thu của khách hàng'),
  chartAccount('331', 'Phải trả cho người bán'),
  chartAccount('6427', 'Chi phí dịch vụ mua ngoài', false),
];

const answerChartWith = (status = 200): void => {
  server.use(
    http.get('*/accounts', () =>
      status === 200 ? HttpResponse.json(CHART) : HttpResponse.json({}, { status }),
    ),
  );
};

const renderPage = (searchParams = '') =>
  renderWithProviders(<PartyBalancesPage />, {
    locale: 'vi',
    route: '/ledger/party-balances',
    searchParams,
    hasUrlMemory: true,
  });

/** How many times the table was asked for. */
const countTableRequests = (): (() => number) => {
  let count = 0;
  server.events.on('request:start', ({ request }) => {
    if (new URL(request.url).pathname.endsWith('/ledger/party-balances')) count += 1;
  });
  return () => count;
};

/** The names the browser was asked to save a file under. */
const watchDownloads = (): string[] => {
  const saved: string[] = [];
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:ledger');
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function recordClick(
    this: HTMLAnchorElement,
  ) {
    saved.push(this.download);
  });
  return saved;
};

const rowOf = async (text: string): Promise<HTMLElement> => {
  const cell = await screen.findByText(text, { selector: 'td, td a' });
  const row = cell.closest('tr');
  if (!row) throw new Error(`no row holds "${text}"`);
  return row;
};

const cellsOf = (row: HTMLElement): (string | null)[] =>
  within(row)
    .getAllByRole('cell')
    .map((cell) => cell.textContent);

describe('PartyBalancesPage', () => {
  beforeAll(() => {
    // jsdom has no layout: the lookup scrolls its active row into view.
    Element.prototype.scrollIntoView = vi.fn();
  });

  beforeEach(() => {
    signInWith(VIEW, mindraFixture);
    answerChartWith();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    server.events.removeAllListeners();
  });

  it('waits for an account before it asks for a table', async () => {
    const requests = countTableRequests();
    renderPage();

    expect(await screen.findByText('Chưa có số dư theo đối tượng')).toBeInTheDocument();
    expect(
      screen.getByText('Chọn tài khoản theo dõi theo đối tượng, ví dụ 131, 331, 141.'),
    ).toBeInTheDocument();
    const field = screen.getByRole('combobox', { name: 'Tài khoản' });
    expect(field).toHaveValue('');
    expect(field).toHaveAttribute('placeholder', 'Chọn tài khoản');
    expect(screen.getByRole('combobox', { name: 'Từ kỳ' })).toHaveTextContent('01/2027');
    expect(screen.getByRole('button', { name: 'Xuất Excel' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'In' })).toBeDisabled();
    expect(screen.getAllByRole('columnheader')).toHaveLength(7);
    expect(requests()).toBe(0);
  });

  it('shows the balances of 331 as the design draws them (Figma 745:26368)', async () => {
    renderPage(`?account=acc-331&${JANUARY}`);

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Số dư theo đối tượng · 331' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Số dư' })).toBeInTheDocument();
    expect(screen.getByText('Pháp nhân: Mindra')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Số dư theo đối tượng' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getByRole('link', { name: 'Bảng cân đối số phát sinh' })).toHaveAttribute(
      'href',
      `/ledger/balances?${JANUARY}`,
    );
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: 'Tài khoản' })).toHaveValue(
        '331 · Phải trả cho người bán',
      ),
    );
    expect(screen.getByRole('combobox', { name: 'Đến kỳ' })).toHaveTextContent('01/2027');
    expect(screen.getByRole('combobox', { name: 'Loại tiền' })).toHaveTextContent('Tất cả');
    expect(
      screen.getByText('Kỳ 01/2027 · dòng tổng bằng số của 331 trên bảng cân đối số phát sinh'),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('columnheader').map((header) => header.textContent)).toEqual([
      'Đối tượng',
      'Dư Nợ đầu kỳ',
      'Dư Có đầu kỳ',
      'Phát sinh Nợ',
      'Phát sinh Có',
      'Dư Nợ cuối kỳ',
      'Dư Có cuối kỳ',
    ]);
    expect(cellsOf(await rowOf('DT00125 Công ty TNHH Vật tư Minh An'))).toEqual([
      'DT00125 Công ty TNHH Vật tư Minh An',
      '',
      '120.000.000',
      '25.000.000',
      '',
      '',
      '95.000.000',
    ]);
    expect(cellsOf(await rowOf('Tổng cộng'))).toEqual([
      'Tổng cộng',
      '',
      '120.000.000',
      '25.000.000',
      '35.200.000',
      '',
      '130.200.000',
    ]);
    expect(
      screen.getByText(
        'Bấm số để truy vết tới sổ chi tiết và bút toán. Đối tác đã bị gộp cộng vào dòng của đối tác giữ lại ở kỳ chưa khóa lúc gộp.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Xuất Excel' })).toBeEnabled();
  });

  it('leads a partner and each of its figures to the sub-ledger (UC 4.9 bước 1)', async () => {
    renderPage(`?account=acc-331&${JANUARY}`);
    const minhAn = within(await rowOf('DT00125 Công ty TNHH Vật tư Minh An'));
    const ofJanuary =
      '/ledger/sub-ledger?account=acc-331&partner=pt-125&from=2027-01-01&to=2027-01-31';

    expect(
      minhAn.getByRole('link', { name: 'DT00125 Công ty TNHH Vật tư Minh An' }),
    ).toHaveAttribute('href', ofJanuary);
    expect(minhAn.getByRole('link', { name: '25.000.000' })).toHaveAttribute('href', ofJanuary);
    // An opening balance: the days before the periods on screen.
    expect(minhAn.getByRole('link', { name: '120.000.000' })).toHaveAttribute(
      'href',
      '/ledger/sub-ledger?account=acc-331&partner=pt-125&from=2026-12-01&to=2026-12-31',
    );
    expect(within(await rowOf('Tổng cộng')).queryByRole('link')).not.toBeInTheDocument();
  });

  it('reads the table of the account chosen, both sides added up apart (QT-73)', async () => {
    renderPage(`?${JANUARY}`);
    await screen.findByText('Chưa có số dư theo đối tượng');

    await userEvent.type(screen.getByRole('combobox', { name: 'Tài khoản' }), 'phai thu');
    await userEvent.click(await screen.findByRole('option', { name: /131/ }));

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Số dư theo đối tượng · 131' }),
    ).toBeInTheDocument();
    expect(cellsOf(await rowOf('Tổng cộng'))).toEqual([
      'Tổng cộng',
      '230.000.000',
      '10.000.000',
      '',
      '',
      '230.000.000',
      '10.000.000',
    ]);
    expect(screen.getByRole('link', { name: 'Bảng cân đối số phát sinh' })).toHaveAttribute(
      'href',
      `/ledger/balances?${JANUARY}`,
    );
  });

  it('says under the field that the account keeps no balance by party (UC 4.8, 5b; Figma 4.8-03)', async () => {
    renderPage(`?account=acc-6427&${JANUARY}`);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Tài khoản 6427 không theo dõi theo đối tượng. Hãy chọn tài khoản theo dõi công nợ theo đối tượng',
    );
    const field = screen.getByRole('combobox', { name: 'Tài khoản' });
    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(field).toHaveAccessibleDescription(/Tài khoản 6427 không theo dõi theo đối tượng/);
    await waitFor(() => expect(field).toHaveValue('6427 · Chi phí dịch vụ mua ngoài'));
    expect(screen.getByText('Chưa có số dư theo đối tượng')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 2 })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Xuất Excel' })).toBeDisabled();
  });

  it('leads an employee to their sub-ledger as it does a partner (UC 4.9 bước 2)', async () => {
    renderPage(`?account=acc-141&${JANUARY}`);
    const borrower = await rowOf('NV001 Lê Quốc Bảo');

    expect(cellsOf(borrower).slice(1)).toEqual(['10.000.000', '', '', '', '10.000.000', '']);
    expect(
      within(borrower)
        .getAllByRole('link')
        .map((link) => link.getAttribute('href')),
    ).toEqual([
      '/ledger/sub-ledger?account=acc-141&employee=emp-1&from=2027-01-01&to=2027-01-31',
      '/ledger/sub-ledger?account=acc-141&employee=emp-1&from=2026-12-01&to=2026-12-31',
      '/ledger/sub-ledger?account=acc-141&employee=emp-1&from=2027-01-01&to=2027-01-31',
    ]);
  });

  it('shows the masked payroll row without a link (QT-59 d)', async () => {
    renderPage('?account=acc-3341');
    const masked = await rowOf('Nhân viên (đã ẩn)');
    expect(cellsOf(masked).slice(1)).toEqual(['', '', '', '420.000.000', '', '420.000.000']);
    expect(within(masked).queryByRole('link')).not.toBeInTheDocument();
  });

  it('takes the table away when the account field is emptied', async () => {
    renderPage(`?account=acc-331&${JANUARY}`);
    await rowOf('Tổng cộng');

    await userEvent.clear(screen.getByRole('combobox', { name: 'Tài khoản' }));

    expect(await screen.findByText('Chưa có số dư theo đối tượng')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 2 })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Xuất Excel' })).toBeDisabled();
  });

  it('still shows the table of the address to a reader who may not read the chart', async () => {
    answerChartWith(403);
    renderPage(`?account=acc-331&${JANUARY}`);

    expect(cellsOf(await rowOf('Tổng cộng')).at(-1)).toBe('130.200.000');
  });

  it('says above the tabs that an incident is open on the books (UC 4.8, 1b; Figma 4.8-04)', async () => {
    server.use(
      http.get('*/ledger/integrity', () => HttpResponse.json(ledgerIntegrityIncidentFixture)),
    );
    renderPage(`?account=acc-331&${JANUARY}`);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Sổ của Mindra đang có sự cố sửa dữ liệu ở kỳ 10/2027, số liệu có thể đã bị sửa ngoài Finny',
    );
    expect(await rowOf('Tổng cộng')).toBeInTheDocument();
  });

  it('2e says so when no party of the account has a figure in the periods', async () => {
    server.use(http.get(TABLE_URL, () => HttpResponse.json({ ...partyBalancesFixture, rows: [] })));
    renderPage(`?account=acc-331&${JANUARY}`);

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Số dư theo đối tượng · 331' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Mindra chưa có số liệu ở kỳ đã chọn')).toBeInTheDocument();
    expect(screen.queryByText('Chưa có số dư theo đối tượng')).not.toBeInTheDocument();
  });

  it('1a shows no figure while "Từ kỳ" is after "Đến kỳ", and says what to change', async () => {
    const requests = countTableRequests();
    renderPage('?account=acc-331&fromPeriod=ap-2027-01&toPeriod=ap-2026-12');

    const refusal = 'Từ kỳ phải trước hoặc bằng Đến kỳ. Hãy chọn lại';
    expect(await screen.findByRole('alert')).toHaveTextContent(refusal);
    expect(screen.getByRole('combobox', { name: 'Đến kỳ' })).toHaveAccessibleDescription(refusal);
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.queryByText('Chưa có số dư theo đối tượng')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Xuất Excel' })).toBeDisabled();
    expect(requests()).toBe(0);

    await userEvent.click(screen.getByRole('combobox', { name: 'Đến kỳ' }));
    await userEvent.click(screen.getByRole('option', { name: '01/2027' }));

    expect(await rowOf('Tổng cộng')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it.each([
    ['the company does not have', EApiErrorCode.NotFound, 404],
    ['whose id cannot be one', EApiErrorCode.ValidationFailed, 400],
  ])('says there is no such account for one %s', async (_, code, status) => {
    server.use(http.get(TABLE_URL, () => HttpResponse.json({ code }, { status })));
    renderPage(`?account=acc-999&${JANUARY}`);

    expect(await screen.findByText('Không tìm thấy tài khoản')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Thử lại' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Xuất Excel' })).toBeDisabled();
  });

  it('offers "Quay lại" only once "Xem theo đối tượng" opened it (UC 4.9 bước 5)', async () => {
    const { router } = renderPage(`?account=acc-331&${JANUARY}`);
    await rowOf('Tổng cộng');
    expect(screen.queryByRole('button', { name: 'Quay lại' })).not.toBeInTheDocument();

    await act(() => router.navigate('/ledger/party-balances', { state: { trace: true } }));
    await userEvent.click(await screen.findByRole('button', { name: 'Quay lại' }));

    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Quay lại' })).not.toBeInTheDocument(),
    );
    expect(router.state.historyAction).toBe('POP');
  });

  it('saves the Excel file of the table on screen under the name the server gives (5.4)', async () => {
    const saved = watchDownloads();
    renderPage(`?account=acc-331&${JANUARY}`);
    await rowOf('Tổng cộng');

    await userEvent.click(screen.getByRole('button', { name: 'Xuất Excel' }));

    await vi.waitFor(() => expect(saved).toEqual([partyBalancesExportFileNameFixture]));
  });

  it('prints the table on screen, from the button before "Xuất Excel" (UC 4.8 bước 7)', async () => {
    vi.spyOn(window, 'print').mockImplementation(() => undefined);
    const asked: string[] = [];
    server.use(
      http.post('*/ledger/party-balances/prints', ({ request }) => {
        asked.push(new URL(request.url).search);
      }),
    );
    renderPage(`?account=acc-331&${JANUARY}`);
    await rowOf('Tổng cộng');

    const print = screen.getByRole('button', { name: 'In' });
    expect(print.nextElementSibling).toBe(screen.getByRole('button', { name: 'Xuất Excel' }));
    await userEvent.click(print);

    await vi.waitFor(() => expect(window.print).toHaveBeenCalledTimes(1));
    expect(asked).toEqual(['?accountId=acc-331&fromPeriodId=ap-2027-01&toPeriodId=ap-2027-01']);
  });

  it('shows the refusal of FIN-13 in the page, without the cell or when the backend refuses', async () => {
    signInWith([], mindraFixture);
    await expectRefusedPage({ routes, route: '/ledger/party-balances', sentence: REFUSAL });

    signInWith(VIEW, mindraFixture);
    server.use(http.get(TABLE_URL, () => HttpResponse.json({}, { status: 403 })));
    renderPage(`?account=acc-331&${JANUARY}`);
    expect(await screen.findByText(REFUSAL)).toBeInTheDocument();
  });
});
