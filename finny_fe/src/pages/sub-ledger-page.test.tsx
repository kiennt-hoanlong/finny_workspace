import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  ELedgerPartnerCode,
  ELedgerPartnerScope,
  ELedgerPartyKind,
  EPartnerStatus,
  EPermissionAction,
} from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  makeAccount,
  mindraFixture,
  partnerFixture,
  partnerPageFixture,
  renderWithProviders,
  server,
  signInWith,
  subLedgerFixture,
} from '@/test-utils';

import { SubLedgerPage } from './sub-ledger-page';

import type { ICodedRef } from '@finny/shared';

const VIEW = [composePermissionCode(EAuditModule.Fin13, EPermissionAction.View)];
const JANUARY = 'from=2027-01-01&to=2027-01-31';
const RENT_LINE = 'je-2027-00002-line-1';
const SONG_HONG = `?account=acc-331&partner=pt-150&${JANUARY}`;

const KH_03 = { id: 'pt-kh-03', code: 'KH-03', name: 'Sông Hồng (MISA)' };

/** 331 of Sông Hồng, KH-03 merged into it: "Theo mã gốc" gives KH-03 a ledger of its own. */
const serveMergedPartner = (): URLSearchParams[] => {
  const asked: URLSearchParams[] = [];
  server.use(
    http.get('*/ledger/accounts/:accountId', ({ request }) => {
      const query = new URL(request.url).searchParams;
      asked.push(query);
      const isOriginal = query.get('partnerScope') === ELedgerPartnerScope.OriginalOnly;
      return HttpResponse.json(
        isOriginal && query.get('partnerId') === KH_03.id
          ? { ...subLedgerFixture, party: { kind: ELedgerPartyKind.Partner, ...KH_03 } }
          : subLedgerFixture,
      );
    }),
    http.get('*/partners', () =>
      HttpResponse.json({
        ...partnerPageFixture,
        items: [{ ...partnerFixture, ...KH_03, status: EPartnerStatus.Merged, searchMatches: [] }],
      }),
    ),
  );
  return asked;
};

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

  it('asks for its Excel file by the codes it shows (UC 4.7 bước 13)', async () => {
    const asked: (string | null)[] = [];
    server.use(
      http.post('*/ledger/accounts/:accountId/export', ({ request }) => {
        asked.push(new URL(request.url).searchParams.get('partnerCode'));
        return HttpResponse.json({ code: EApiErrorCode.LedgerExportEmpty }, { status: 422 });
      }),
    );
    renderPage(SONG_HONG);
    await rowOf('Cộng phát sinh');

    await userEvent.click(screen.getByRole('button', { name: 'Xuất Excel' }));
    await waitFor(() => expect(asked).toEqual([null]));
    await userEvent.click(screen.getByRole('combobox', { name: 'Hiện mã đối tác' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Mã lúc ghi sổ' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Xuất Excel' })).toBeEnabled());
    await userEvent.click(screen.getByRole('button', { name: 'Xuất Excel' }));

    await waitFor(() => expect(asked).toEqual([null, ELedgerPartnerCode.Posted]));
  });

  it('reads the lines of a merged partner alone by its original code (UC 4.7, 4d)', async () => {
    const asked = serveMergedPartner();
    renderPage(SONG_HONG);
    await screen.findByRole('heading', { level: 2, name: 'Sổ chi tiết 331 · DT00150' });
    const getPartner = () => screen.getByRole('combobox', { name: 'Đối tác' });

    await userEvent.click(getPartner());
    await userEvent.click(
      await screen.findByRole('option', { name: 'Theo mã gốc (không quy về đối tác giữ lại)' }),
    );
    await userEvent.click(getPartner());
    await userEvent.click(await screen.findByRole('option', { name: /KH-03/ }));

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Sổ chi tiết 331 · KH-03' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('01/01/2027 – 31/01/2027 · theo mã gốc, không quy về đối tác giữ lại'),
    ).toBeInTheDocument();
    expect(getPartner()).toHaveValue('KH-03 · Sông Hồng (MISA)');
    expect(within(await rowOf('Số dư đầu kỳ')).getByRole('link', { name: '0' })).toHaveAttribute(
      'href',
      '/ledger/sub-ledger?account=acc-331&partner=pt-kh-03&from=2026-12-01&to=2026-12-31&partnerScope=original',
    );
    expect(asked.at(-1)?.get('partnerId')).toBe(KH_03.id);
    expect(asked.at(-1)?.get('partnerScope')).toBe(ELedgerPartnerScope.OriginalOnly);
  });

  it('names the partner kept when the address names one merged into it', async () => {
    serveMergedPartner();
    renderPage(`?account=acc-331&partner=${KH_03.id}&${JANUARY}`);

    await screen.findByRole('heading', { level: 2, name: 'Sổ chi tiết 331 · DT00150' });
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: 'Đối tác' })).toHaveValue(
        'DT00150 · Công ty TNHH Sông Hồng',
      ),
    );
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

  describe('of one cash source (UC 4.7 bước 4, FIN-02 UC 4.16 bước 1)', () => {
    const OLD = { id: 'fs-old', code: 'OLD-HL', name: 'Tiền gửi cũ' };

    /** Answers the ledger of 331 narrowed to the source asked for; 404 for one it does not know. */
    const serveSources = (known: ICodedRef[]): (string | null)[] => {
      const asked: (string | null)[] = [];
      server.use(
        http.get('*/ledger/accounts/:accountId', ({ request }) => {
          const id = new URL(request.url).searchParams.get('fundSourceId');
          asked.push(id);
          const fundSource = known.find((source) => source.id === id) ?? null;
          return id !== null && fundSource === null
            ? HttpResponse.json(
                { statusCode: 404, code: EApiErrorCode.NotFound, message: 'x' },
                { status: 404 },
              )
            : HttpResponse.json({ ...subLedgerFixture, party: null, fundSource });
        }),
      );
      return asked;
    };

    it('H112 opens on the source of the link, one out of use too, and keeps it for the days before', async () => {
      const asked = serveSources([OLD]);
      renderPage(`?account=acc-331&cashSource=${OLD.id}&${JANUARY}`);

      expect(
        await screen.findByRole('heading', { level: 2, name: 'Sổ chi tiết 331 · OLD-HL' }),
      ).toBeInTheDocument();
      expect(screen.getByRole('combobox', { name: 'Nguồn tiền' })).toHaveTextContent(
        'OLD-HL · Tiền gửi cũ',
      );
      expect(asked).toEqual([OLD.id]);
      expect(
        within(await rowOf('Số dư đầu kỳ'))
          .getByRole('link', { name: '0' })
          .getAttribute('href'),
      ).toContain(`cashSource=${OLD.id}`);
    });

    it('H113 "Tất cả" shows the whole account again', async () => {
      const asked = serveSources([OLD]);
      renderPage(`?account=acc-331&cashSource=${OLD.id}&${JANUARY}`);
      await screen.findByRole('heading', { level: 2, name: 'Sổ chi tiết 331 · OLD-HL' });

      await userEvent.click(screen.getByRole('combobox', { name: 'Nguồn tiền' }));
      await userEvent.click(await screen.findByRole('option', { name: 'Tất cả' }));

      expect(
        await screen.findByRole('heading', { level: 2, name: /^Sổ chi tiết tài khoản 331 / }),
      ).toBeInTheDocument();
      expect(asked).toEqual([OLD.id, null]);
    });

    it('forgets the source when another account is chosen: a source has one account', async () => {
      server.use(
        http.get('*/accounts', () =>
          HttpResponse.json([
            makeAccount({ id: 'acc-331', code: '331', name: 'Phải trả cho người bán' }),
            makeAccount({ id: 'acc-111', code: '111', name: 'Tiền mặt' }),
          ]),
        ),
      );
      const asked = serveSources([OLD]);
      renderPage(`?account=acc-331&cashSource=${OLD.id}&${JANUARY}`);
      await screen.findByRole('heading', { level: 2, name: 'Sổ chi tiết 331 · OLD-HL' });

      const account = screen.getByRole('combobox', { name: 'Tài khoản' });
      await userEvent.clear(account);
      await userEvent.type(account, '111');
      await userEvent.click(await screen.findByRole('option', { name: /Tiền mặt/ }));

      await waitFor(() => expect(asked.at(-1)).toBeNull());
      expect(screen.getByRole('combobox', { name: 'Nguồn tiền' })).toHaveTextContent('Tất cả');
    });

    it('R115 says so when the company has no such source', async () => {
      const asked = serveSources([]);
      renderPage(`?account=acc-331&cashSource=fs-none&${JANUARY}`);

      expect(
        await screen.findByText('Không tìm thấy tài khoản hoặc nguồn tiền'),
      ).toBeInTheDocument();
      const field = screen.getByRole('combobox', { name: 'Nguồn tiền' });
      expect(field).toHaveTextContent('Nguồn tiền không có trong danh sách');

      // The way out the page names works.
      await userEvent.click(field);
      await userEvent.click(await screen.findByRole('option', { name: 'Tất cả' }));
      expect(
        await screen.findByRole('heading', { level: 2, name: /^Sổ chi tiết tài khoản 331 / }),
      ).toBeInTheDocument();
      expect(asked).toEqual(['fs-none', null]);
    });
  });
});
