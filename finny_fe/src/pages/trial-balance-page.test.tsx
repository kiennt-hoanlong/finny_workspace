import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EPermissionAction,
} from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  accountingOverviewFixture,
  expectRefusedPage,
  findTrialBalanceFixture,
  mindraFixture,
  renderWithProviders,
  server,
  signInWith,
  trialBalanceExportFileNameFixture,
  trialBalanceFixture,
} from '@/test-utils';

import { routes } from '../router';
import { TrialBalancePage } from './trial-balance-page';

import type { ITrialBalance } from '@finny/shared';

const VIEW = [composePermissionCode(EAuditModule.Fin13, EPermissionAction.View)];
const TABLE_URL = '*/ledger/trial-balance';
const EXPORT_URL = '*/ledger/trial-balance/export';
const REFUSAL = 'Bạn không có quyền xem sổ kế toán tại Mindra. Hãy liên hệ quản trị viên';

const renderPage = (searchParams = '') =>
  renderWithProviders(<TrialBalancePage />, {
    locale: 'vi',
    route: '/ledger/balances',
    searchParams,
    hasUrlMemory: true,
  });

/** The query strings the table was asked with, in order. */
const watchTableRequests = (): string[] => {
  const asked: string[] = [];
  server.use(
    http.get(TABLE_URL, ({ request }) => {
      const query = new URL(request.url).searchParams;
      asked.push(query.toString());
      return HttpResponse.json(findTrialBalanceFixture(query));
    }),
  );
  return asked;
};

const answerWith = (balance: ITrialBalance): void => {
  server.use(http.get(TABLE_URL, () => HttpResponse.json(balance)));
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

const rowOf = async (code: string): Promise<HTMLElement> => {
  const cell = await screen.findByText(code, { selector: 'td, td span' });
  const row = cell.closest('tr');
  if (!row) throw new Error(`no row holds "${code}"`);
  return row;
};

const cellsOf = (row: HTMLElement): (string | null)[] =>
  within(row)
    .getAllByRole('cell')
    .map((cell) => cell.textContent);

const accountCodes = (): (string | null)[] =>
  screen
    .getAllByRole('row')
    .slice(1, -1)
    .map((row) => cellsOf(row)[0] ?? null);

const choose = async (field: string, option: string): Promise<void> => {
  await userEvent.click(screen.getByRole('combobox', { name: field }));
  await userEvent.click(screen.getByRole('option', { name: option }));
};

describe('TrialBalancePage', () => {
  beforeEach(() => {
    signInWith(VIEW, mindraFixture);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows the title row, the tabs, the filters and the table as the design draws them (Figma 736:337366)', async () => {
    renderPage();

    expect(await rowOf('331')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Số dư' })).toBeInTheDocument();
    expect(screen.getByText('Pháp nhân: Mindra, kỳ 01/2027')).toBeInTheDocument();
    const breadcrumb = screen.getByRole('navigation', { name: 'Đường dẫn' });
    expect(within(breadcrumb).getByRole('link', { name: 'Kế toán' })).toHaveAttribute(
      'href',
      '/ledger',
    );
    const tabs = screen.getByRole('navigation', { name: 'Các bảng của trang Số dư' });
    expect(within(tabs).getByRole('link', { name: 'Bảng cân đối số phát sinh' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(within(tabs).getByRole('link', { name: 'Số dư theo đối tượng' })).toHaveAttribute(
      'href',
      '/ledger/party-balances?fromPeriod=ap-2027-01&toPeriod=ap-2027-01',
    );
    expect(screen.getByRole('combobox', { name: 'Từ kỳ' })).toHaveTextContent('Từ kỳ: 01/2027');
    expect(screen.getByRole('combobox', { name: 'Đến kỳ' })).toHaveTextContent('Đến kỳ: 01/2027');
    expect(screen.getByRole('combobox', { name: 'Loại tiền' })).toHaveTextContent(
      'Loại tiền: Tất cả',
    );
    expect(screen.getByRole('switch', { name: 'Hiện tài khoản không có số' })).not.toBeChecked();
    expect(
      screen.getByRole('heading', { level: 2, name: 'Bảng cân đối số phát sinh' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Ẩn tài khoản không có số · bấm số để truy vết')).toBeInTheDocument();

    expect(screen.getAllByRole('columnheader').map((header) => header.textContent)).toEqual([
      'Tài khoản',
      'Dư Nợ đầu kỳ',
      'Dư Có đầu kỳ',
      'Phát sinh Nợ',
      'Phát sinh Có',
      'Dư Nợ cuối kỳ',
      'Dư Có cuối kỳ',
      '',
    ]);
    // The tree starts closed: only the accounts at its top.
    expect(accountCodes()).toEqual([
      '111',
      '112',
      '131',
      '133',
      '141',
      '331',
      '333',
      '411',
      '421',
      '642',
    ]);
    // QT-73: 131 shows a debit and a credit balance at once.
    expect(cellsOf(await rowOf('131'))).toEqual([
      '131',
      '230.000.000',
      '10.000.000',
      '',
      '',
      '230.000.000',
      '10.000.000',
      'Xem theo đối tượng',
    ]);
    expect(cellsOf(await rowOf('Tổng cộng'))).toEqual([
      'Tổng cộng',
      '1.390.000.000',
      '1.390.000.000',
      '68.200.000',
      '68.200.000',
      '1.400.200.000',
      '1.400.200.000',
      '',
    ]);
  });

  it('opens and closes a parent account (UC 4.8 bước 3)', async () => {
    renderPage();
    const toggle = await screen.findByRole('button', { name: 'Tài khoản 642' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');

    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(accountCodes().slice(-3)).toEqual(['642', '6423', '6427']);
    expect(cellsOf(await rowOf('6427')).slice(1, 6)).toEqual([
      '',
      '',
      '32.000.000',
      '',
      '32.000.000',
    ]);

    await userEvent.click(toggle);
    expect(accountCodes().slice(-1)).toEqual(['642']);
    expect(screen.queryByText('6427')).not.toBeInTheDocument();
  });

  it('leads each figure to the ledger of its days and a tracked account to its parties (UC 4.9 bước 1)', async () => {
    renderPage();
    const payables = within(await rowOf('331'));

    // A figure of the period: the days of the periods on screen.
    expect(payables.getByRole('link', { name: '25.000.000' })).toHaveAttribute(
      'href',
      '/ledger/general-ledger?account=acc-331&from=2027-01-01&to=2027-01-31',
    );
    expect(payables.getByRole('link', { name: '130.200.000' })).toHaveAttribute(
      'href',
      '/ledger/general-ledger?account=acc-331&from=2027-01-01&to=2027-01-31',
    );
    // An opening balance: the days before them (1b).
    expect(payables.getByRole('link', { name: '120.000.000' })).toHaveAttribute(
      'href',
      '/ledger/general-ledger?account=acc-331&from=2026-12-01&to=2026-12-31',
    );
    expect(payables.getByRole('link', { name: 'Xem theo đối tượng' })).toHaveAttribute(
      'href',
      '/ledger/party-balances?account=acc-331&fromPeriod=ap-2027-01&toPeriod=ap-2027-01',
    );
    // 133 keeps no balance by party; a cell without a figure holds no link.
    const inputVat = within(await rowOf('133'));
    expect(inputVat.getAllByRole('link').map((link) => link.textContent)).toEqual([
      '3.200.000',
      '3.200.000',
    ]);
    // The total row adds up accounts: nothing to open.
    expect(within(await rowOf('Tổng cộng')).queryByRole('link')).not.toBeInTheDocument();
  });

  it('hands "Xem theo đối tượng" the way back to it (UC 4.9 bước 5)', async () => {
    const { router } = renderPage();
    const payables = within(await rowOf('331'));

    await userEvent.click(payables.getByRole('link', { name: 'Xem theo đối tượng' }));

    expect(router.state.location.pathname).toBe('/ledger/party-balances');
    expect(router.state.location.state).toEqual({ trace: true });
  });

  it('leaves the opening balances of the first period on Finny without a link (UC 4.9, 1a)', async () => {
    answerWith({
      ...trialBalanceFixture,
      range: { ...trialBalanceFixture.range, isFirstPeriod: true, previousRange: null },
    });
    renderPage();
    const deposits = within(await rowOf('112'));

    expect(deposits.getByText('1.100.000.000')).toBeInTheDocument();
    expect(deposits.queryByRole('link', { name: '1.100.000.000' })).not.toBeInTheDocument();
    expect(deposits.getByRole('link', { name: '1.075.000.000' })).toBeInTheDocument();
  });

  it('asks for the accounts without figures when the switch is on (UC 4.8, 2a)', async () => {
    const asked = watchTableRequests();
    renderPage();
    await rowOf('141');
    expect(asked).toEqual(['fromPeriodId=ap-2027-01&toPeriodId=ap-2027-01']);
    expect(screen.queryByText('138')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('switch', { name: 'Hiện tài khoản không có số' }));

    expect(cellsOf(await rowOf('138'))).toEqual(['138', '', '', '', '', '', '', '']);
    expect(asked.at(-1)).toBe('fromPeriodId=ap-2027-01&toPeriodId=ap-2027-01&includeZero=true');
    expect(screen.getByText('Bấm số để truy vết')).toBeInTheDocument();
  });

  it('reads the periods from the address, and writes the ones chosen to it (UC 4.8 bước 1)', async () => {
    const asked = watchTableRequests();
    renderPage('?fromPeriod=ap-2026-12&toPeriod=ap-2027-01');

    await rowOf('331');
    expect(asked).toEqual(['fromPeriodId=ap-2026-12&toPeriodId=ap-2027-01']);
    expect(screen.getByText('Pháp nhân: Mindra, kỳ 12/2026 – 01/2027')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Số dư theo đối tượng' })).toHaveAttribute(
      'href',
      '/ledger/party-balances?fromPeriod=ap-2026-12&toPeriod=ap-2027-01',
    );

    await choose('Từ kỳ', 'Từ kỳ: 01/2027');

    expect(await screen.findByText('Pháp nhân: Mindra, kỳ 01/2027')).toBeInTheDocument();
    expect(asked.slice(1)).toEqual(['fromPeriodId=ap-2027-01&toPeriodId=ap-2027-01']);
  });

  it('1a shows no figure while "Từ kỳ" is after "Đến kỳ", and says what to change', async () => {
    const asked = watchTableRequests();
    renderPage('?fromPeriod=ap-2027-01&toPeriod=ap-2027-01');
    await rowOf('331');

    await choose('Đến kỳ', 'Đến kỳ: 12/2026');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Từ kỳ phải trước hoặc bằng Đến kỳ. Hãy chọn lại',
    );
    const lastPeriod = screen.getByRole('combobox', { name: 'Đến kỳ' });
    expect(lastPeriod).toHaveTextContent('Đến kỳ: 12/2026');
    expect(lastPeriod).toHaveAttribute('aria-invalid', 'true');
    expect(lastPeriod).toHaveAccessibleDescription(
      'Từ kỳ phải trước hoặc bằng Đến kỳ. Hãy chọn lại',
    );
    // The other end stays as it was chosen: nothing moves by itself.
    const firstPeriod = screen.getByRole('combobox', { name: 'Từ kỳ' });
    expect(firstPeriod).toHaveTextContent('Từ kỳ: 01/2027');
    expect(firstPeriod).not.toHaveAttribute('aria-invalid', 'true');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.getByText('Pháp nhân: Mindra')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Xuất Excel' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'In' })).toBeDisabled();
    // The other tab opens on the same two periods, and refuses them too.
    expect(screen.getByRole('link', { name: 'Số dư theo đối tượng' })).toHaveAttribute(
      'href',
      '/ledger/party-balances?fromPeriod=ap-2027-01&toPeriod=ap-2026-12',
    );

    await choose('Từ kỳ', 'Từ kỳ: 12/2026');

    expect(await rowOf('331')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(asked).toEqual([
      'fromPeriodId=ap-2027-01&toPeriodId=ap-2027-01',
      'fromPeriodId=ap-2026-12&toPeriodId=ap-2026-12',
    ]);
  });

  it('saves the Excel file of the periods on screen under the name the server gives (5.4)', async () => {
    const saved = watchDownloads();
    renderPage();
    await rowOf('331');

    await userEvent.click(screen.getByRole('button', { name: 'Xuất Excel' }));

    await vi.waitFor(() => expect(saved).toEqual([trialBalanceExportFileNameFixture]));
  });

  it('prints the table under the filters on screen, from the button before "Xuất Excel" (bước 7)', async () => {
    vi.spyOn(window, 'print').mockImplementation(() => undefined);
    const asked: string[] = [];
    server.use(
      http.post('*/ledger/trial-balance/prints', ({ request }) => {
        asked.push(new URL(request.url).search);
      }),
    );
    renderPage('?zero=true&version=MISA');
    await rowOf('331');

    const print = screen.getByRole('button', { name: 'In' });
    expect(print.nextElementSibling).toBe(screen.getByRole('button', { name: 'Xuất Excel' }));
    await userEvent.click(print);

    await vi.waitFor(() => expect(window.print).toHaveBeenCalledTimes(1));
    expect(asked).toEqual([
      '?fromPeriodId=ap-2027-01&toPeriodId=ap-2027-01&includeZero=true&version=MISA',
    ]);
  });

  it('says so in a toast when there is no line to export (5.4)', async () => {
    server.use(
      http.post(EXPORT_URL, () =>
        HttpResponse.json({ code: EApiErrorCode.LedgerExportEmpty }, { status: 422 }),
      ),
    );
    renderPage();
    await rowOf('331');

    await userEvent.click(screen.getByRole('button', { name: 'Xuất Excel' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Không có dòng nào để xuất. Hãy đổi điều kiện lọc',
    );
  });

  it('2e says so when no account has a figure in the periods', async () => {
    answerWith({ ...trialBalanceFixture, rows: [] });
    renderPage();

    expect(await screen.findByText('Mindra chưa có số liệu ở kỳ đã chọn')).toBeInTheDocument();
    const hint = 'Bật "Hiện tài khoản không có số" để xem mọi tài khoản.';
    expect(screen.getByText(hint)).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('switch', { name: 'Hiện tài khoản không có số' }));
    await waitFor(() => expect(screen.queryByText(hint)).not.toBeInTheDocument());
    expect(screen.getByText('Mindra chưa có số liệu ở kỳ đã chọn')).toBeInTheDocument();
  });

  it('says so when the company has no accounting period yet', async () => {
    server.use(
      http.get('*/accounting/overview', () =>
        HttpResponse.json({ ...accountingOverviewFixture, periods: [], currentPeriodId: null }),
      ),
    );
    const asked = watchTableRequests();
    renderPage();

    expect(await screen.findByText('Chưa có kỳ kế toán')).toBeInTheDocument();
    expect(screen.getByText('Pháp nhân: Mindra')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Xuất Excel' })).toBeDisabled();
    expect(asked).toEqual([]);
  });

  it('offers to try again when the table cannot be read', async () => {
    server.use(http.get(TABLE_URL, () => HttpResponse.json({}, { status: 500 })));
    renderPage();
    const retry = await screen.findByRole('button', { name: 'Thử lại' });

    server.resetHandlers();
    signInWith(VIEW, mindraFixture);
    await userEvent.click(retry);

    expect(await rowOf('331')).toBeInTheDocument();
  });

  it('shows the refusal of FIN-13 in the page, without the cell or when the backend refuses', async () => {
    signInWith([], mindraFixture);
    await expectRefusedPage({ routes, route: '/ledger/balances', sentence: REFUSAL });

    signInWith(VIEW, mindraFixture);
    server.use(http.get(TABLE_URL, () => HttpResponse.json({}, { status: 403 })));
    renderPage();
    expect(await screen.findByText(REFUSAL)).toBeInTheDocument();
  });
});
