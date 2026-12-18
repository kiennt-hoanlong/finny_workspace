import { useState } from 'react';

import { EApiErrorCode } from '@finny/shared';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { delay, http, HttpResponse } from 'msw';

import { hasErrorCode } from '@/lib';
import {
  accountLedgerFixture,
  emptyAccountLedgerFixture,
  ledgerExportFileNameFixture,
  renderWithProviders,
  server,
  subLedgerFixture,
} from '@/test-utils';

import {
  useAccountLedgerExport,
  useAccountLedgerQuery,
  usePartyBalancesQuery,
  useTrialBalanceQuery,
} from './hooks';

import type { TAccountLedgerRequest } from './types';

const JANUARY = { fromPeriodId: 'ap-2027-01', toPeriodId: 'ap-2027-01' };
const payables: TAccountLedgerRequest = {
  accountId: accountLedgerFixture.account.id,
  from: '2027-01-01',
  to: '2027-01-31',
};
const ofOnePartner = { ...payables, partnerId: subLedgerFixture.party?.id };
const withoutLines = { ...payables, accountId: emptyAccountLedgerFixture.account.id };

const TablesProbe = ({ isReady = true }: { isReady?: boolean }) => {
  const [request, setRequest] = useState(isReady ? payables : null);
  const ledger = useAccountLedgerQuery(request);
  const trialBalance = useTrialBalanceQuery(request ? JANUARY : null);
  const partyBalances = usePartyBalancesQuery(
    request ? { ...JANUARY, accountId: request.accountId } : null,
  );
  const age = ledger.isPlaceholderData ? 'kept' : 'fresh';
  return (
    <>
      <button onClick={() => setRequest(ofOnePartner)} type="button">
        narrow
      </button>
      <button onClick={() => setRequest(null)} type="button">
        clear
      </button>
      <p>{ledger.data ? `ledger ${ledger.data.lines.length} lines ${age}` : 'no ledger'}</p>
      <p>{trialBalance.data ? `trial balance ${trialBalance.data.rows.length} rows` : 'no rows'}</p>
      <p>{partyBalances.data ? `${partyBalances.data.rows.length} parties` : 'no parties'}</p>
    </>
  );
};

const describeFailure = (error: Error | null): string => {
  if (!error) return 'no error';
  return hasErrorCode(error, EApiErrorCode.LedgerExportEmpty) ? 'nothing to export' : 'failed';
};

const ExportProbe = ({ request = payables }: { request?: TAccountLedgerRequest }) => {
  const { start, isExporting, error, clearError } = useAccountLedgerExport();
  return (
    <>
      <button onClick={() => start(request)} type="button">
        export
      </button>
      <button onClick={clearError} type="button">
        dismiss
      </button>
      <p role="status">{`${isExporting ? 'exporting' : 'idle'}, ${describeFailure(error)}`}</p>
    </>
  );
};

/** Counts the requests to the ledger routes; the default handlers still answer. */
const countRequests = () => {
  let count = 0;
  server.use(
    http.all(/\/ledger\//, () => {
      count += 1;
    }),
  );
  return () => count;
};

/** The names the browser was asked to save a file under. */
const watchDownloads = () => {
  const saved: string[] = [];
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:ledger');
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function recordClick(
    this: HTMLAnchorElement,
  ) {
    saved.push(this.download);
  });
  return saved;
};

const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const status = () => screen.getByRole('status');

describe('ledger hooks', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('the tables', () => {
    it('ask nothing and hold nothing until the filters are complete', async () => {
      const requests = countRequests();
      renderWithProviders(<TablesProbe isReady={false} />);

      expect(await screen.findByText('no ledger')).toBeInTheDocument();
      expect(screen.getByText('no rows')).toBeInTheDocument();
      expect(screen.getByText('no parties')).toBeInTheDocument();
      expect(requests()).toBe(0);
    });

    it('are read once the filters are complete', async () => {
      renderWithProviders(<TablesProbe />);

      expect(await screen.findByText('ledger 3 lines fresh')).toBeInTheDocument();
      expect(await screen.findByText('trial balance 17 rows')).toBeInTheDocument();
      expect(await screen.findByText('2 parties')).toBeInTheDocument();
    });

    it('stay on screen while other filters load, and go when the filters are cleared', async () => {
      renderWithProviders(<TablesProbe />);
      expect(await screen.findByText('ledger 3 lines fresh')).toBeInTheDocument();

      press('narrow');
      expect(screen.getByText('ledger 3 lines kept')).toBeInTheDocument();
      expect(await screen.findByText('ledger 2 lines fresh')).toBeInTheDocument();

      press('clear');
      expect(screen.getByText('no ledger')).toBeInTheDocument();
    });
  });

  describe('an Excel export', () => {
    it('saves the file under the name the server gave it', async () => {
      const saved = watchDownloads();
      // Long enough for the page to show that it is exporting; the default handler then answers.
      server.use(http.post('*/ledger/accounts/:accountId/export', async () => delay(50)));
      renderWithProviders(<ExportProbe />);
      expect(status()).toHaveTextContent('idle, no error');

      press('export');

      await waitFor(() => expect(status()).toHaveTextContent('exporting, no error'));
      await waitFor(() => expect(saved).toEqual([ledgerExportFileNameFixture]));
      await waitFor(() => expect(status()).toHaveTextContent('idle, no error'));
    });

    it('asks for one file when the button is pressed twice', async () => {
      const saved = watchDownloads();
      const requests = countRequests();
      renderWithProviders(<ExportProbe />);

      press('export');
      press('export');

      await waitFor(() => expect(saved).toHaveLength(1));
      expect(requests()).toBe(1);
    });

    it('gives the refusal to the page, saves nothing, and forgets it when told', async () => {
      const saved = watchDownloads();
      renderWithProviders(<ExportProbe request={withoutLines} />);

      press('export');
      await waitFor(() => expect(status()).toHaveTextContent('idle, nothing to export'));
      expect(saved).toEqual([]);

      press('dismiss');
      await waitFor(() => expect(status()).toHaveTextContent('idle, no error'));
    });

    it('is not sent again on its own after a failure, and can be started again', async () => {
      const saved = watchDownloads();
      let attempts = 0;
      server.use(
        http.post('*/ledger/accounts/:accountId/export', async () => {
          attempts += 1;
          if (attempts > 1) return undefined;
          await delay(10);
          return HttpResponse.json({}, { status: 504 });
        }),
      );
      renderWithProviders(<ExportProbe />);

      press('export');
      await waitFor(() => expect(status()).toHaveTextContent('idle, failed'));
      expect(attempts).toBe(1);

      press('export');
      await waitFor(() => expect(saved).toEqual([ledgerExportFileNameFixture]));
      expect(status()).toHaveTextContent('no error');
    });
  });
});
