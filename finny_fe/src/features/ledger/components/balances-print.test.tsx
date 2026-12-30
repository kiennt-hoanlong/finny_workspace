import { EApiErrorCode, EBooksVersion } from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  makePartyBalancesPrint,
  makeTrialBalancePrint,
  maskedPartyBalancesFixture,
  mindraFixture,
  partyBalancesFixture,
  renderWithProviders,
  server,
  signInWith,
  trialBalanceFixture,
  trialBalanceWithZeroFixture,
} from '@/test-utils';

import { PartyBalancesPrintButton } from './party-balances-print';
import { TrialBalancePrintButton } from './trial-balance-print';

import type { IPartyBalancesPrint, ITrialBalancePrint } from '@finny/shared';
import type { ComponentProps } from 'react';

const TRIAL_URL = '*/ledger/trial-balance/prints';
const PARTY_URL = '*/ledger/party-balances/prints';
const JANUARY = { fromPeriodId: 'ap-2027-01', toPeriodId: 'ap-2027-01' };
const PAYABLES = { accountId: 'acc-331', ...JANUARY };

const FIGURES = [
  'Dư Nợ đầu kỳ',
  'Dư Có đầu kỳ',
  'Phát sinh Nợ',
  'Phát sinh Có',
  'Dư Nợ cuối kỳ',
  'Dư Có cuối kỳ',
];
const OPEN_PERIOD = 'Kỳ chưa khóa, số liệu còn thay đổi';

/** Answers each print with `print`, and keeps the query it was asked with. */
const answerWith = (
  url: string,
  print: ITrialBalancePrint | IPartyBalancesPrint,
): Record<string, string>[] => {
  const asked: Record<string, string>[] = [];
  server.use(
    http.post(url, ({ request }) => {
      asked.push(Object.fromEntries(new URL(request.url).searchParams));
      return HttpResponse.json(print);
    }),
  );
  return asked;
};

const renderTrial = (query: ComponentProps<typeof TrialBalancePrintButton>['query'] = JANUARY) =>
  renderWithProviders(<TrialBalancePrintButton query={query} />, { locale: 'vi' });
const renderParties = (
  query: ComponentProps<typeof PartyBalancesPrintButton>['query'] = PAYABLES,
) => renderWithProviders(<PartyBalancesPrintButton query={query} />, { locale: 'vi' });

const pressPrint = async (): Promise<(string | null)[][]> => {
  await userEvent.click(await screen.findByRole('button', { name: 'In' }));
  return within(await screen.findByRole('table'))
    .getAllByRole('row')
    .map((row) => [...row.children].map((cell) => cell.textContent));
};

/** Those of these texts that are not on the paper. */
const missingOf = (texts: string[]): string[] => texts.filter((text) => !screen.queryByText(text));

describe('"In" of the two tables of "Số dư" (UC 4.8 bước 7)', () => {
  beforeEach(() => {
    signInWith([], mindraFixture);
    vi.spyOn(window, 'print').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('TrialBalancePrintButton', () => {
    it('prints every account by number and name, those folded on screen too', async () => {
      const asked = answerWith(TRIAL_URL, makeTrialBalancePrint(trialBalanceFixture));
      renderTrial();
      const rows = await pressPrint();

      expect(asked).toEqual([JANUARY]);
      expect(rows[0]).toEqual(['Tài khoản', 'Tên tài khoản', ...FIGURES]);
      expect(rows.slice(1, -1).map(([code]) => code)).toEqual(
        trialBalanceFixture.rows.map(({ account }) => account.code),
      );
      expect(rows.find(([code]) => code === '1121')).toEqual([
        '1121',
        'Tiền gửi ngân hàng VND',
        '800.000.000',
        '',
        '',
        '25.000.000',
        '775.000.000',
        '',
      ]);
      expect(rows.at(-1)).toEqual([
        'Tổng cộng',
        '',
        '1.390.000.000',
        '1.390.000.000',
        '68.200.000',
        '68.200.000',
        '1.400.200.000',
        '1.400.200.000',
      ]);
      expect(window.print).toHaveBeenCalledTimes(1);
    });

    it('has the head and the places to sign of a book (UC 4.7 bước 7)', async () => {
      answerWith(TRIAL_URL, makeTrialBalancePrint(trialBalanceFixture));
      renderTrial();
      await pressPrint();

      expect(
        screen.getByRole('heading', { name: 'Bảng cân đối số phát sinh' }),
      ).toBeInTheDocument();
      expect(
        missingOf([
          'Pháp nhân: Mindra',
          'Người in: Trần Thị Bình',
          'In lúc 31/01/2027 17:00',
          'Từ 01/01/2027 đến 31/01/2027 · Bộ lọc: Version gốc',
          OPEN_PERIOD,
          'Người lập sổ',
          'Kế toán trưởng',
          'Người đại diện theo pháp luật',
        ]),
      ).toEqual([]);
    });

    it('names the version and the accounts without figures it was asked for', async () => {
      const print = makeTrialBalancePrint(trialBalanceWithZeroFixture);
      const asked = answerWith(TRIAL_URL, { ...print, hasOpenPeriod: false });
      renderTrial({ ...JANUARY, includeZero: true, version: EBooksVersion.Misa });
      const rows = await pressPrint();

      expect(asked).toEqual([{ ...JANUARY, includeZero: 'true', version: 'MISA' }]);
      expect(rows.find(([code]) => code === '138')).toEqual([
        '138',
        'Phải thu khác',
        ...FIGURES.map(() => ''),
      ]);
      expect(
        missingOf([
          'Từ 01/01/2027 đến 31/01/2027 · Bộ lọc: Version MISA, hiện tài khoản không có số',
        ]),
      ).toEqual([]);
      expect(screen.queryByText(OPEN_PERIOD)).not.toBeInTheDocument();
    });

    it('prints nothing when no account has a figure, and says so', async () => {
      server.use(
        http.post(TRIAL_URL, () =>
          HttpResponse.json({ code: EApiErrorCode.BookPrintEmpty }, { status: 422 }),
        ),
      );
      renderTrial();
      await userEvent.click(await screen.findByRole('button', { name: 'In' }));

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Không có dòng nào để in. Hãy đổi điều kiện lọc',
      );
      expect(window.print).not.toHaveBeenCalled();
      await waitFor(() => expect(screen.getByRole('button', { name: 'In' })).toBeEnabled());
    });

    it('waits for periods that are in order', async () => {
      renderTrial(null);

      expect(await screen.findByRole('button', { name: 'In' })).toBeDisabled();
    });
  });

  describe('PartyBalancesPrintButton', () => {
    it('prints the rows of the screen under the name of the account', async () => {
      const asked = answerWith(PARTY_URL, makePartyBalancesPrint(partyBalancesFixture));
      renderParties();
      const rows = await pressPrint();

      expect(asked).toEqual([PAYABLES]);
      expect(
        screen.getByRole('heading', { name: 'Số dư theo đối tượng · 331 Phải trả cho người bán' }),
      ).toBeInTheDocument();
      expect(
        missingOf([
          'Số dư theo đối tượng',
          'Từ 01/01/2027 đến 31/01/2027 · Bộ lọc: Version gốc',
          OPEN_PERIOD,
          'Người lập sổ',
        ]),
      ).toEqual([]);
      expect(rows).toEqual([
        ['Đối tượng', ...FIGURES],
        [
          'DT00125 Công ty TNHH Vật tư Minh An',
          '',
          '120.000.000',
          '25.000.000',
          '',
          '',
          '95.000.000',
        ],
        ['DT00150 Công ty TNHH Sông Hồng', '', '', '', '35.200.000', '', '35.200.000'],
        ['Tổng cộng', '', '120.000.000', '25.000.000', '35.200.000', '', '130.200.000'],
      ]);
    });

    it('has one row, of nobody by name, for the employees whose pay is hidden (QT-59 d)', async () => {
      answerWith(PARTY_URL, makePartyBalancesPrint(maskedPartyBalancesFixture));
      renderParties({ ...PAYABLES, accountId: 'acc-3341' });
      const rows = await pressPrint();

      expect(rows.slice(1).map(([name]) => name)).toEqual(['Nhân viên (đã ẩn)', 'Tổng cộng']);
    });

    it('waits for an account with a table', async () => {
      renderParties(null);

      expect(await screen.findByRole('button', { name: 'In' })).toBeDisabled();
    });
  });
});
