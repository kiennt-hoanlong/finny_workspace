import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EPermissionAction,
} from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';

import {
  accountLedgerFixture,
  makeAccount,
  mindraFixture,
  orphanMisaEntryDetailFixture,
  renderWithProviders,
  server,
  signInWith,
} from '@/test-utils';

import { GeneralLedgerPage } from './general-ledger-page';
import { MisaEntryPage } from './misa-entry-page';
import { PartyBalancesPage } from './party-balances-page';
import { SubLedgerPage } from './sub-ledger-page';
import { TrialBalancePage } from './trial-balance-page';

import type { ReactElement } from 'react';

const VIEW = [composePermissionCode(EAuditModule.Fin13, EPermissionAction.View)];
const DAYS = 'from=2027-01-01&to=2027-01-31';
const PERIODS = 'fromPeriod=ap-2027-01&toPeriod=ap-2027-01';
const RENT_LINE = 'je-2027-00002-line-1';

interface IBook {
  ui: ReactElement;
  route: string;
  /** Of the address: enough for the page to read its table. */
  filters: string;
  /** Stands on the page once its table is there. */
  shown: string;
}

const GENERAL_LEDGER: IBook = {
  ui: <GeneralLedgerPage />,
  route: '/ledger/general-ledger',
  filters: `account=acc-331&${DAYS}`,
  shown: 'Số dư cuối kỳ',
};
const SUB_LEDGER: IBook = {
  ui: <SubLedgerPage />,
  route: '/ledger/sub-ledger',
  filters: `account=acc-331&partner=pt-150&${DAYS}`,
  shown: 'Số dư cuối kỳ',
};
const TRIAL_BALANCE: IBook = {
  ui: <TrialBalancePage />,
  route: '/ledger/balances',
  filters: PERIODS,
  shown: '331',
};
const PARTY_BALANCES: IBook = {
  ui: <PartyBalancesPage />,
  route: '/ledger/party-balances',
  filters: `account=acc-331&${PERIODS}`,
  shown: 'DT00125 Công ty TNHH Vật tư Minh An',
};
const BOOKS: [string, IBook][] = [
  ['"Sổ cái"', GENERAL_LEDGER],
  ['"Sổ chi tiết"', SUB_LEDGER],
  ['"Bảng cân đối số phát sinh"', TRIAL_BALANCE],
  ['"Số dư theo đối tượng"', PARTY_BALANCES],
];

/** The version named by each request for a table of the books, or for its file, in order. */
const watchVersions = () => {
  const asked: { method: string; version: string | null }[] = [];
  server.events.on('request:start', ({ request: { method, url } }) => {
    const { pathname, searchParams } = new URL(url);
    if (/\/ledger\/(accounts|trial-balance|party-balances)/.test(pathname)) {
      asked.push({ method, version: searchParams.get('version') });
    }
  });
  return asked;
};

const rowOf = async (text: string): Promise<HTMLElement> => {
  const cell = await screen.findByText(text, { selector: 'td, td a, td span' });
  const row = cell.closest('tr');
  if (!row) throw new Error(`no row holds "${text}"`);
  return row;
};

const cellsOf = (row: HTMLElement): (string | null)[] =>
  within(row)
    .getAllByRole('cell')
    .map((cell) => cell.textContent);

const headers = (): (string | null)[] =>
  screen.getAllByRole('columnheader').map((header) => header.textContent);

/** How many columns each row fills: a row short of a cell would leave the last ones undrawn. */
const rowWidths = (): number[] =>
  screen
    .getAllByRole('row')
    .map((row) =>
      Array.from(row.children).reduce(
        (width, cell) => width + Number(cell.getAttribute('colspan') ?? 1),
        0,
      ),
    );

const openBook = async ({ ui, route, filters, shown }: IBook, more = '') => {
  const written: string[] = [];
  renderWithProviders(ui, {
    locale: 'vi',
    route,
    searchParams: `?${filters}${more}`,
    hasUrlMemory: true,
    onUrlUpdate: ({ queryString }) => written.push(queryString),
  });
  await rowOf(shown);
  return written;
};

const choose = async (version: string): Promise<void> => {
  await userEvent.click(screen.getByRole('combobox', { name: 'Version' }));
  await userEvent.click(await screen.findByRole('option', { name: version }));
};

describe('the version of the books on screen (FIN-13 UC 4.7 bước 14, UC 4.8 bước 1)', () => {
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

  afterEach(() => {
    vi.restoreAllMocks();
    server.events.removeAllListeners();
  });

  it.each(BOOKS)(
    '%s opens on the original, and reads the MISA version once chosen',
    async (_, book) => {
      const asked = watchVersions();
      const written = await openBook(book);
      expect(screen.getByRole('combobox', { name: 'Version' })).toHaveTextContent('Version gốc');
      expect(asked).toEqual([{ method: 'GET', version: null }]);

      await choose('Version MISA');

      await waitFor(() => expect(asked.at(-1)).toEqual({ method: 'GET', version: 'MISA' }));
      // The other filters stay as they were.
      expect(new URLSearchParams(written.at(-1)).get('version')).toBe('MISA');
      expect(new URLSearchParams(written.at(-1)).toString()).toContain(book.filters);
      await rowOf(book.shown);

      await choose('Version gốc');

      await waitFor(() =>
        expect(new URLSearchParams(written.at(-1)).toString()).toBe(book.filters),
      );
    },
  );

  it.each(BOOKS)('%s exports the version on screen', async (_, book) => {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:ledger');
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockReturnValue(undefined);
    const asked = watchVersions();
    await openBook(book, '&version=MISA');

    await userEvent.click(screen.getByRole('button', { name: 'Xuất Excel' }));

    await waitFor(() => expect(asked.at(-1)).toEqual({ method: 'POST', version: 'MISA' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Xuất Excel' })).toBeEnabled());
  });

  it('says of every line of a ledger how its entry stands, in two columns more', async () => {
    await openBook(GENERAL_LEDGER, '&version=MISA');

    expect(headers().slice(-3)).toEqual(['Số dư', 'Trạng thái', 'Nhãn']);
    expect(cellsOf(await rowOf('Thuê văn phòng tháng 1')).slice(-2)).toEqual([
      'Chưa chốt',
      'Đã sửa khác version gốc',
    ]);
    expect(cellsOf(await rowOf('Trả nợ Minh An')).slice(-2)).toEqual(['Đã chốt', '—']);
    expect(cellsOf(await rowOf('Phí dịch vụ kế toán tháng 1')).slice(-2)).toEqual([
      'Chưa chốt',
      'Để lại, chưa chốt',
    ]);
    expect(cellsOf(await rowOf('Số dư cuối kỳ')).slice(-3)).toEqual(['130.200.000 Có', '', '']);
    expect(rowWidths()).toEqual(rowWidths().map(() => 9));
  });

  it('has neither column in the original', async () => {
    await openBook(GENERAL_LEDGER);

    expect(headers().at(-1)).toBe('Số dư');
    expect(rowWidths()).toEqual(rowWidths().map(() => 7));
  });

  it('has both columns over a ledger without a line, after those of a foreign currency', async () => {
    await openBook({ ...GENERAL_LEDGER, filters: `account=acc-1122&${DAYS}` }, '&version=MISA');

    expect(await rowOf('Không có phát sinh trong kỳ')).toBeInTheDocument();
    expect(headers().slice(4, 7)).toEqual(['Loại tiền', 'Số tiền nguyên tệ', 'Tỷ giá']);
    expect(headers().slice(-2)).toEqual(['Trạng thái', 'Nhãn']);
    expect(rowWidths()).toEqual(rowWidths().map(() => 12));
  });

  it('leads on in the MISA version from "Sổ cái"', async () => {
    await openBook(GENERAL_LEDGER, '&version=MISA');
    const rent = within(await rowOf('Thuê văn phòng tháng 1'));

    expect(rent.getByRole('link', { name: 'BT-2027-00002 · PKT-2027-00002' })).toHaveAttribute(
      'href',
      `/ledger/entries/je-2027-00002/misa?line=${RENT_LINE}`,
    );
    expect(rent.getByRole('link', { name: 'Thuê văn phòng tháng 1' })).toHaveAttribute(
      'href',
      `/ledger/sub-ledger?account=acc-331&partner=pt-150&${DAYS}&line=${RENT_LINE}&version=MISA`,
    );
    expect(
      within(await rowOf('Số dư đầu kỳ')).getByRole('link', { name: '120.000.000 Có' }),
    ).toHaveAttribute(
      'href',
      '/ledger/general-ledger?account=acc-331&from=2026-12-01&to=2026-12-31&version=MISA',
    );
  });

  it('leads on in the MISA version from "Sổ chi tiết"', async () => {
    await openBook(SUB_LEDGER, '&version=MISA');
    const rent = within(await rowOf('Thuê văn phòng tháng 1'));
    const entryPath = `/ledger/entries/je-2027-00002/misa?line=${RENT_LINE}`;

    expect(rent.getByRole('link', { name: 'BT-2027-00002 · PKT-2027-00002' })).toHaveAttribute(
      'href',
      entryPath,
    );
    // One link is read out, not two that lead to the same place.
    expect(rent.getByText('Thuê văn phòng tháng 1', { selector: 'a' })).toHaveAttribute(
      'aria-hidden',
      'true',
    );
    expect(within(await rowOf('Số dư đầu kỳ')).getByRole('link', { name: '0' })).toHaveAttribute(
      'href',
      '/ledger/sub-ledger?account=acc-331&partner=pt-150&from=2026-12-01&to=2026-12-31&version=MISA',
    );
  });

  it('forgets the row a trace brought out: a line of one version is not one of the other', async () => {
    const written = await openBook(SUB_LEDGER, `&line=${RENT_LINE}`);
    expect(await rowOf('Thuê văn phòng tháng 1')).toHaveAttribute('aria-current', 'true');

    await choose('Version MISA');

    await waitFor(() => expect(written).toHaveLength(1));
    expect(new URLSearchParams(written[0]).has('line')).toBe(false);
  });

  it('leads on in the MISA version from "Bảng cân đối số phát sinh"', async () => {
    await openBook(TRIAL_BALANCE, '&version=MISA');
    const payables = within(await rowOf('331'));

    expect(payables.getByRole('link', { name: '25.000.000' })).toHaveAttribute(
      'href',
      `/ledger/general-ledger?account=acc-331&${DAYS}&version=MISA`,
    );
    expect(payables.getByRole('link', { name: '120.000.000' })).toHaveAttribute(
      'href',
      '/ledger/general-ledger?account=acc-331&from=2026-12-01&to=2026-12-31&version=MISA',
    );
    expect(payables.getByRole('link', { name: 'Xem theo đối tượng' })).toHaveAttribute(
      'href',
      `/ledger/party-balances?account=acc-331&${PERIODS}&version=MISA`,
    );
    expect(screen.getByRole('link', { name: 'Số dư theo đối tượng' })).toHaveAttribute(
      'href',
      `/ledger/party-balances?${PERIODS}&version=MISA`,
    );
  });

  it('leads on in the MISA version from "Số dư theo đối tượng"', async () => {
    await openBook(PARTY_BALANCES, '&version=MISA');
    const minhAn = within(await rowOf('DT00125 Công ty TNHH Vật tư Minh An'));
    const ofJanuary = `/ledger/sub-ledger?account=acc-331&partner=pt-125&${DAYS}&version=MISA`;

    expect(
      minhAn.getByRole('link', { name: 'DT00125 Công ty TNHH Vật tư Minh An' }),
    ).toHaveAttribute('href', ofJanuary);
    expect(minhAn.getByRole('link', { name: '25.000.000' })).toHaveAttribute('href', ofJanuary);
    expect(screen.getByRole('link', { name: 'Bảng cân đối số phát sinh' })).toHaveAttribute(
      'href',
      `/ledger/balances?${PERIODS}&version=MISA`,
    );
  });

  it('keeps the lines of the version before on screen while the other one loads', async () => {
    await openBook(GENERAL_LEDGER);
    let answer = (): void => undefined;
    const isHeld = new Promise<void>((resolve) => {
      answer = resolve;
    });
    server.use(
      http.get('*/ledger/accounts/:accountId', async () => {
        await isHeld;
        return HttpResponse.json({ ...accountLedgerFixture, lines: [], lineCount: 0 });
      }),
    );

    await choose('Version MISA');

    // They still lead on in the version they are of, and the two columns wait for their lines.
    const rent = await rowOf('Thuê văn phòng tháng 1');
    expect(within(rent).getByRole('link', { name: /BT-2027-00002/ })).toHaveAttribute(
      'href',
      `/ledger/entries/je-2027-00002?line=${RENT_LINE}`,
    );
    expect(within(rent).getByRole('link', { name: 'Thuê văn phòng tháng 1' })).toHaveAttribute(
      'href',
      `/ledger/sub-ledger?account=acc-331&partner=pt-150&${DAYS}&line=${RENT_LINE}`,
    );
    expect(cellsOf(rent).slice(-3)).toEqual(['153.000.000 Có', '', '']);
    answer();
    expect(await rowOf('Không có phát sinh trong kỳ')).toBeInTheDocument();
  });

  describe('an entry opened from a ledger, no longer of the MISA version', () => {
    const MISA_URL = '*/journal-entries/:id/misa-version';
    const { filters } = GENERAL_LEDGER;

    /** Opens the rent of January from "Sổ cái" in the MISA version. */
    const openEntry = async () => {
      const { router } = renderWithProviders(
        <Routes>
          <Route element={<GeneralLedgerPage />} path="ledger/general-ledger" />
          <Route element={<MisaEntryPage />} path="ledger/entries/:entryId/misa" />
        </Routes>,
        {
          locale: 'vi',
          route: GENERAL_LEDGER.route,
          searchParams: `?${filters}&version=MISA`,
          hasUrlMemory: true,
        },
      );
      await userEvent.click(
        await screen.findByRole('link', { name: 'BT-2027-00002 · PKT-2027-00002' }),
      );
      return router;
    };

    /** The ledger it was opened from, with its version and its filters. */
    const expectLedger = async (router: Awaited<ReturnType<typeof openEntry>>): Promise<void> => {
      await waitFor(() => expect(router.state.location.pathname).toBe(GENERAL_LEDGER.route));
      expect(new URLSearchParams(router.state.location.search)).toEqual(
        new URLSearchParams(`version=MISA&${filters}`),
      );
      expect(await rowOf('Thuê văn phòng tháng 1')).toBeInTheDocument();
    };

    it('leads back to that ledger once "Lấy theo version gốc" took it out (UC 4.20 bước 4)', async () => {
      server.use(
        http.get(MISA_URL, () => HttpResponse.json(orphanMisaEntryDetailFixture)),
        http.post(`${MISA_URL}/take-original`, () => HttpResponse.json({ detail: null })),
      );
      const router = await openEntry();

      await userEvent.click(await screen.findByRole('button', { name: 'Lấy theo version gốc' }));

      await expectLedger(router);
      expect(
        screen.getByText('Đã đưa bút toán BT-2027-00001 ra khỏi version MISA'),
      ).toBeInTheDocument();
    });

    it('leads back to it when someone else took it out before (UC 4.18, 2a)', async () => {
      const gone = { code: EApiErrorCode.MisaEntryNotFound, mentions: ['BT-2027-00002'] };
      server.use(http.get(MISA_URL, () => HttpResponse.json(gone, { status: 404 })));
      const router = await openEntry();

      await expectLedger(router);
      expect(
        screen.getByText(
          'Không tìm thấy bút toán BT-2027-00002. Hãy quay về danh sách rồi chọn lại',
        ),
      ).toBeInTheDocument();
    });
  });
});
