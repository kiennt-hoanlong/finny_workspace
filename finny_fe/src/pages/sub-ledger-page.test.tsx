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
  makeAccount,
  mindraFixture,
  renderWithProviders,
  server,
  signInWith,
  subLedgerFixture,
} from '@/test-utils';

import { SubLedgerPage } from './sub-ledger-page';

const VIEW = [composePermissionCode(EAuditModule.Fin13, EPermissionAction.View)];
const JANUARY = 'from=2027-01-01&to=2027-01-31';
const RENT_LINE = 'je-2027-00002-line-1';
const SONG_HONG = `?account=acc-331&partner=pt-150&${JANUARY}`;

const renderPage = (searchParams = '') =>
  renderWithProviders(<SubLedgerPage />, {
    locale: 'vi',
    route: '/ledger/sub-ledger',
    searchParams,
    hasUrlMemory: true,
  });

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

describe('SubLedgerPage', () => {
  beforeAll(() => {
    // jsdom has no layout: the lookup scrolls its active row into view.
    Element.prototype.scrollIntoView = vi.fn();
  });

  beforeEach(() => {
    signInWith(VIEW, mindraFixture);
    server.use(
      http.get('*/accounts', () =>
        HttpResponse.json([
          makeAccount({
            id: 'acc-331',
            code: '331',
            name: 'Phải trả cho người bán',
            tracksPartner: true,
          }),
        ]),
      ),
    );
  });

  it('shows the sub-ledger of 331 for DT00150, the traced row brought out (design 4.9-03)', async () => {
    renderPage(`${SONG_HONG}&line=${RENT_LINE}`);

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Sổ chi tiết 331 · DT00150' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Sổ chi tiết' })).toBeInTheDocument();
    expect(
      screen.getByText('01/01/2027 – 31/01/2027 · số dư lấy từ số dư theo đối tượng'),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: 'Đối tác' })).toHaveValue(
        'DT00150 · Công ty TNHH Sông Hồng',
      ),
    );
    expect(screen.getByRole('combobox', { name: 'Hiện mã đối tác' })).toHaveTextContent(
      'Mã hiện tại',
    );
    expect(cellsOf(await rowOf('Số dư đầu kỳ')).at(-1)).toBe('0');
    const rent = await rowOf('Thuê văn phòng tháng 1');
    expect(rent).toHaveAttribute('aria-current', 'true');
    expect(cellsOf(rent).slice(4)).toEqual(['', '33.000.000', '33.000.000 Có']);
    expect(await rowOf('Phí dịch vụ kế toán tháng 1')).not.toHaveAttribute('aria-current');
    expect(cellsOf(await rowOf('Cộng phát sinh')).slice(4, 6)).toEqual(['0', '35.200.000']);
    expect(cellsOf(await rowOf('Số dư cuối kỳ')).at(-1)).toBe('35.200.000 Có');
  });

  it('opens the entry of every row, and the sub-ledger of the days before (UC 4.9)', async () => {
    renderPage(SONG_HONG);
    const rent = within(await rowOf('Thuê văn phòng tháng 1'));
    const entryPath = `/ledger/entries/je-2027-00002?line=${RENT_LINE}`;

    expect(rent.getByRole('link', { name: 'BT-2027-00002 · PKT-2027-00002' })).toHaveAttribute(
      'href',
      entryPath,
    );
    expect(rent.getByText('Thuê văn phòng tháng 1', { selector: 'a' })).toHaveAttribute(
      'href',
      entryPath,
    );
    expect(within(await rowOf('Số dư đầu kỳ')).getByRole('link', { name: '0' })).toHaveAttribute(
      'href',
      '/ledger/sub-ledger?account=acc-331&partner=pt-150&from=2026-12-01&to=2026-12-31',
    );
  });

  it('puts the code a line was posted under before its text on asking (FIN-03 UC 4.10 bước 6)', async () => {
    // The rent was posted while Sông Hồng still had the code KH-03.
    const lines = subLedgerFixture.lines.map((line) =>
      line.id === RENT_LINE && line.partner
        ? { ...line, partner: { ...line.partner, postedCode: 'KH-03' } }
        : line,
    );
    server.use(
      http.get('*/ledger/accounts/:accountId', () =>
        HttpResponse.json({ ...subLedgerFixture, lines }),
      ),
    );
    renderPage(SONG_HONG);
    await rowOf('Thuê văn phòng tháng 1');

    await userEvent.click(screen.getByRole('combobox', { name: 'Hiện mã đối tác' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Mã lúc ghi sổ' }));

    expect(await rowOf('KH-03 · Thuê văn phòng tháng 1')).toBeInTheDocument();
    expect(await rowOf('Phí dịch vụ kế toán tháng 1')).toBeInTheDocument();
  });

  it('reads the whole account while no partner is chosen', async () => {
    renderPage(`?account=acc-331&${JANUARY}`);

    expect(
      await screen.findByRole('heading', {
        level: 2,
        name: 'Sổ chi tiết tài khoản 331 · Phải trả cho người bán',
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Đối tác' })).toHaveValue('');
    expect(cellsOf(await rowOf('Số dư cuối kỳ')).at(-1)).toBe('130.200.000 Có');
  });

  it('does not blame the account when the partner may be the one missing', async () => {
    server.use(
      http.get('*/ledger/accounts/:accountId', () =>
        HttpResponse.json({ code: EApiErrorCode.NotFound }, { status: 404 }),
      ),
    );
    renderPage(`?account=acc-331&partner=pt-999&${JANUARY}`);

    expect(await screen.findByText('Không tìm thấy tài khoản hoặc đối tác')).toBeInTheDocument();
  });
});
