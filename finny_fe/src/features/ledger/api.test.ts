import {
  EApiErrorCode,
  ELedgerPartnerScope,
  ELedgerPartyKind,
  JOURNAL_AMOUNT_MAX,
} from '@finny/shared';
import { http, HttpResponse } from 'msw';

import { ApiContractError } from '@/lib';
import {
  accountLedgerFixture,
  emptyAccountLedgerFixture,
  firstPeriodAccountLedgerFixture,
  ledgerExportFileNameFixture,
  maskedPartyBalancesFixture,
  maskedPayrollLedgerFixture,
  midPeriodAccountLedgerFixture,
  partyBalancesExportFileNameFixture,
  partyBalancesFixture,
  server,
  subLedgerFixture,
  tooWideLedgerRangeFixture,
  trialBalanceExportFileNameFixture,
  trialBalanceFixture,
  trialBalanceWithZeroFixture,
  untrackedAccountFixture,
} from '@/test-utils';

import {
  exportAccountLedger,
  exportPartyBalances,
  exportTrialBalance,
  getAccountLedger,
  getPartyBalances,
  getTrialBalance,
} from './api';

import type { IAccountLedger } from '@finny/shared';
import type { JsonBodyType } from 'msw';

import type { TAccountLedgerRequest } from './types';

const JANUARY = { fromPeriodId: 'ap-2027-01', toPeriodId: 'ap-2027-01' };
const JANUARY_DAYS = 'from=2027-01-01&to=2027-01-31';
const JANUARY_PERIODS = 'fromPeriodId=ap-2027-01&toPeriodId=ap-2027-01';
const PAYABLES = accountLedgerFixture.account.id;

/** The request that reads `ledger` back: its account, its days and the party it is narrowed to. */
const requestOf = ({ account, range, party }: IAccountLedger): TAccountLedgerRequest => ({
  accountId: account.id,
  from: range.from,
  to: range.to,
  partnerId: party?.id,
});

/** Every request to the ledger routes, as the backend would receive it. */
const recordRequests = () => {
  const requests: { method: string; path: string; body: unknown }[] = [];
  server.use(
    http.all(/\/ledger\//, async ({ request }) => {
      const url = new URL(request.url);
      const text = await request.clone().text();
      requests.push({
        method: request.method,
        path: `${url.pathname.replace('/api/backend', '')}${url.search}`,
        body: text ? (JSON.parse(text) as unknown) : null,
      });
      // Falls through to the default handlers, which answer.
    }),
  );
  return requests;
};

const answerLedgerWith = (ledger: JsonBodyType) =>
  server.use(http.get('*/ledger/accounts/:accountId', () => HttpResponse.json(ledger)));

describe('ledger API', () => {
  describe('the ledger of an account', () => {
    it('is asked by days or by periods, with the filters given and none of the empty ones', async () => {
      const requests = recordRequests();

      await getAccountLedger({
        ...requestOf(accountLedgerFixture),
        q: '',
        partnerScope: ELedgerPartnerScope.OriginalOnly,
      });
      await getAccountLedger({ accountId: PAYABLES, ...JANUARY, partnerId: 'pt-150' });

      expect(requests).toEqual([
        {
          method: 'GET',
          path: `/ledger/accounts/${PAYABLES}?${JANUARY_DAYS}&partnerScope=ORIGINAL_ONLY`,
          body: null,
        },
        {
          method: 'GET',
          path: `/ledger/accounts/${PAYABLES}?${JANUARY_PERIODS}&partnerId=pt-150`,
          body: null,
        },
      ]);
    });

    it.each([
      ['with lines', accountLedgerFixture],
      ['narrowed to one partner', subLedgerFixture],
      ['without a line', emptyAccountLedgerFixture],
      ['of the first period', firstPeriodAccountLedgerFixture],
      ['of days inside a period', midPeriodAccountLedgerFixture],
      ['with a merged payroll row', maskedPayrollLedgerFixture],
    ])('answers a ledger %s', async (_name, ledger) => {
      await expect(getAccountLedger(requestOf(ledger))).resolves.toEqual(ledger);
    });

    it('opens the first period at 0 with nothing before it', async () => {
      const { range, openingBalance } = await getAccountLedger(
        requestOf(firstPeriodAccountLedgerFixture),
      );

      expect(range).toMatchObject({ isFirstPeriod: true, previousRange: null });
      expect(openingBalance?.amount).toBe(0);
    });

    it('names the days before a range that starts inside a period', async () => {
      const { range } = await getAccountLedger(requestOf(midPeriodAccountLedgerFixture));

      expect(range).toMatchObject({
        startsPeriod: false,
        endsPeriod: false,
        previousRange: { from: '2027-01-01', to: '2027-01-09' },
      });
    });

    it('hides lines under a search and keeps the balances and the totals of the whole ledger', async () => {
      const ledger = await getAccountLedger({
        ...requestOf(accountLedgerFixture),
        q: 'BT-2027-00003',
      });

      expect(ledger.lines.map(({ entry }) => entry.entryNumber)).toEqual(['BT-2027-00003']);
      expect(ledger).toMatchObject({
        lineCount: 3,
        totalDebit: accountLedgerFixture.totalDebit,
        totalCredit: accountLedgerFixture.totalCredit,
        openingBalance: accountLedgerFixture.openingBalance,
        closingBalance: accountLedgerFixture.closingBalance,
      });
    });

    it('is refused for days that hold too many lines', async () => {
      const outcome = getAccountLedger({ accountId: PAYABLES, ...tooWideLedgerRangeFixture });

      await expect(outcome).rejects.toMatchObject({
        status: 422,
        code: EApiErrorCode.LedgerRangeTooWide,
      });
    });

    it.each([
      ['a rate', { currencyCode: 'USD', amount: '1300.50', exchangeRate: '25375' }],
      ['no rate, as a revaluation', { currencyCode: 'USD', amount: '0.00', exchangeRate: null }],
    ])('takes a foreign amount as a decimal string, with %s', async (_case, foreign) => {
      const [line] = accountLedgerFixture.lines;
      answerLedgerWith({ ...accountLedgerFixture, lines: [{ ...line, foreign }] });

      const ledger = await getAccountLedger(requestOf(accountLedgerFixture));

      expect(ledger.lines[0]?.foreign).toEqual(foreign);
    });

    it('takes a total past the largest amount of a line, whatever its size (BA-Q-090)', async () => {
      const totalDebit = 10 * JOURNAL_AMOUNT_MAX;
      answerLedgerWith({ ...accountLedgerFixture, totalDebit });

      const ledger = await getAccountLedger(requestOf(accountLedgerFixture));

      expect(totalDebit).toBeGreaterThan(Number.MAX_SAFE_INTEGER);
      expect(ledger.totalDebit).toBe(totalDebit);
    });

    it.each([
      ['a signed balance', { openingBalance: -120_000_000 }],
      ['a negative amount', { totalDebit: -1 }],
      ['a fraction of a dong', { totalCredit: 35_200_000.5 }],
      [
        'a foreign amount as a number',
        {
          lines: [
            {
              ...accountLedgerFixture.lines[0],
              foreign: { currencyCode: 'USD', amount: 1300.5, exchangeRate: '25375' },
            },
          ],
        },
      ],
    ])('throws ApiContractError for %s', async (_name, wrong) => {
      answerLedgerWith({ ...accountLedgerFixture, ...wrong });

      await expect(getAccountLedger(requestOf(accountLedgerFixture))).rejects.toBeInstanceOf(
        ApiContractError,
      );
    });
  });

  describe('the trial balance', () => {
    it('is asked by periods, and sends a switch only when it is on', async () => {
      const requests = recordRequests();

      const table = await getTrialBalance({ ...JANUARY, includeZero: false });
      const withZero = await getTrialBalance({
        ...JANUARY,
        currencyCode: 'USD',
        includeZero: true,
      });

      expect(requests.map(({ path }) => path)).toEqual([
        `/ledger/trial-balance?${JANUARY_PERIODS}`,
        `/ledger/trial-balance?${JANUARY_PERIODS}&currencyCode=USD&includeZero=true`,
      ]);
      expect(table).toEqual(trialBalanceFixture);
      expect(withZero).toEqual(trialBalanceWithZeroFixture);
    });

    it('throws ApiContractError for a row without its six figures', async () => {
      const [row] = trialBalanceFixture.rows;
      server.use(
        http.get('*/ledger/trial-balance', () =>
          HttpResponse.json({ ...trialBalanceFixture, rows: [{ ...row, closingCredit: null }] }),
        ),
      );

      await expect(getTrialBalance(JANUARY)).rejects.toBeInstanceOf(ApiContractError);
    });
  });

  describe('the balances by party', () => {
    it('are asked for one account, with the filters given', async () => {
      const requests = recordRequests();

      const table = await getPartyBalances({
        ...JANUARY,
        accountId: PAYABLES,
        partyKind: ELedgerPartyKind.Partner,
        partnerScope: ELedgerPartnerScope.MergedIntoKept,
      });

      expect(requests.map(({ path }) => path)).toEqual([
        `/ledger/party-balances?${JANUARY_PERIODS}&accountId=${PAYABLES}&partyKind=PARTNER&partnerScope=MERGED_INTO_KEPT`,
      ]);
      expect(table).toEqual(partyBalancesFixture);
    });

    it('come as one row without a party for a reader who does not see pay', async () => {
      const table = await getPartyBalances({
        fromPeriodId: 'ap-2027-03',
        toPeriodId: 'ap-2027-03',
        accountId: maskedPartyBalancesFixture.account.id,
      });

      expect(table.rows).toEqual([expect.objectContaining({ party: null, payrollMasked: true })]);
    });

    it('are refused for an account that keeps none, which the refusal names', async () => {
      const outcome = getPartyBalances({ ...JANUARY, accountId: untrackedAccountFixture.id });

      await expect(outcome).rejects.toMatchObject({
        status: 422,
        code: EApiErrorCode.AccountNotPartyTracked,
        mentions: [untrackedAccountFixture.code],
      });
    });
  });

  describe('the Excel exports', () => {
    it('post the filters of the table and answer the file under the name the server gave it', async () => {
      const requests = recordRequests();

      const ledger = await exportAccountLedger({ ...requestOf(accountLedgerFixture), q: 'BT' });
      const trialBalance = await exportTrialBalance({ ...JANUARY, includeZero: true });
      const partyBalances = await exportPartyBalances({ ...JANUARY, accountId: PAYABLES });

      expect(requests).toEqual([
        {
          method: 'POST',
          path: `/ledger/accounts/${PAYABLES}/export?${JANUARY_DAYS}&q=BT`,
          body: {},
        },
        {
          method: 'POST',
          path: `/ledger/trial-balance/export?${JANUARY_PERIODS}&includeZero=true`,
          body: {},
        },
        {
          method: 'POST',
          path: `/ledger/party-balances/export?${JANUARY_PERIODS}&accountId=${PAYABLES}`,
          body: {},
        },
      ]);
      expect([ledger.fileName, trialBalance.fileName, partyBalances.fileName]).toEqual([
        ledgerExportFileNameFixture,
        trialBalanceExportFileNameFixture,
        partyBalancesExportFileNameFixture,
      ]);
      expect(ledger.blob.size).toBeGreaterThan(0);
    });

    it.each([
      ['a ledger without a line', requestOf(emptyAccountLedgerFixture)],
      ['a search that hides every line', { ...requestOf(accountLedgerFixture), q: 'no such' }],
    ])('are refused for %s', async (_name, request) => {
      await expect(exportAccountLedger(request)).rejects.toMatchObject({
        status: 422,
        code: EApiErrorCode.LedgerExportEmpty,
      });
    });

    it('are refused for the balances by party of an account that keeps none', async () => {
      const outcome = exportPartyBalances({ ...JANUARY, accountId: untrackedAccountFixture.id });

      await expect(outcome).rejects.toMatchObject({
        code: EApiErrorCode.AccountNotPartyTracked,
      });
    });
  });
});
