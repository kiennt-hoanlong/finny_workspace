import { EApiErrorCode } from '@finny/shared';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';

import { useAccountingOverviewQuery } from '@/features/journal';
import {
  findReconciliationRunDetailFixture,
  openDiscrepancyFixture,
  recalculationRunDetailFixture,
  reconciliationRefusalFixtures,
  renderWithProviders,
  runningRecalculationRunFixture,
  server,
} from '@/test-utils';

import {
  useOpenDiscrepanciesQuery,
  useRecalculateBalancesMutation,
  useReconciliationRunQuery,
  useReconciliationRunsQuery,
  useResolveDiscrepancyMutation,
} from './hooks';

const NOTE = 'Các dòng bút toán đúng, số dư lưu sai';
const BEAT_MS = 20;
const RUNNING_ID = runningRecalculationRunFixture.id;

const RUNS_URL = '*/balance-reconciliation/runs';
const RUN_URL = '*/balance-reconciliation/runs/:id';
const OPEN_URL = '*/balance-reconciliation/open-discrepancies';
const RESOLVE_URL = '*/balance-reconciliation/discrepancies/:id/resolve';
const RECALCULATE_URL = '*/balance-reconciliation/recalculate';

interface IProbeProps {
  runId?: string;
  refetchInterval?: number;
  onDone?: (closedCount: number) => void;
  onOutdated?: () => void;
}

const ReconciliationProbe = ({
  runId,
  refetchInterval,
  onDone = vi.fn(),
  onOutdated = vi.fn(),
}: IProbeProps) => {
  const runs = useReconciliationRunsQuery({});
  const open = useOpenDiscrepanciesQuery();
  const overview = useAccountingOverviewQuery();
  const run = useReconciliationRunQuery(runId ? { id: runId } : null, { refetchInterval });
  const resolve = useResolveDiscrepancyMutation({
    onDone: ({ closedCount }) => onDone(closedCount),
    onOutdated,
  });
  const recalculate = useRecalculateBalancesMutation();
  const onResolve = () =>
    resolve.mutate({
      discrepancyId: openDiscrepancyFixture.id,
      input: { note: NOTE, storedFileIds: [] },
    });
  const onRecalculate = () => recalculate.mutate({ note: NOTE });
  const isLoaded = runs.isSuccess && open.isSuccess && overview.isSuccess;
  return (
    <>
      <p>{isLoaded ? `open ${open.data.meta.total}` : 'loading'}</p>
      <p>{run.isSuccess ? `run ${run.data.status}` : 'no run'}</p>
      <button onClick={onResolve} type="button">
        resolve
      </button>
      <button onClick={onRecalculate} type="button">
        recalculate
      </button>
      <p role="status">{`${resolve.status} ${recalculate.status}`}</p>
    </>
  );
};

/** Counts the reads of each list a write changes; the default handlers still answer them. */
const countReads = () => {
  const reads = { runs: 0, open: 0, overview: 0 };
  server.use(
    http.get(RUNS_URL, () => {
      reads.runs += 1;
    }),
    http.get(OPEN_URL, () => {
      reads.open += 1;
    }),
    http.get('*/accounting/overview', () => {
      reads.overview += 1;
    }),
  );
  return reads;
};

const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const pause = async (ms: number) =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

describe('balance reconciliation hooks', () => {
  it('asks nothing about a run until one is chosen', async () => {
    let runReads = 0;
    server.use(
      http.get(RUN_URL, () => {
        runReads += 1;
      }),
    );
    renderWithProviders(<ReconciliationProbe />);

    expect(await screen.findByText('open 1')).toBeInTheDocument();
    expect(screen.getByText('no run')).toBeInTheDocument();
    expect(runReads).toBe(0);
  });

  it('reads the runs, the open lines and the overview again once a line is marked, then tells it is done', async () => {
    const reads = countReads();
    const readsWhenDone: object[] = [];
    const onDone = vi.fn(() => {
      readsWhenDone.push({ ...reads });
    });
    renderWithProviders(<ReconciliationProbe onDone={onDone} />);
    expect(await screen.findByText('open 1')).toBeInTheDocument();

    press('resolve');

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(/^success/));
    expect(reads).toEqual({ runs: 2, open: 2, overview: 2 });
    expect(onDone).toHaveBeenCalledExactlyOnceWith(1);
    expect(readsWhenDone).toEqual([reads]);
  });

  it.each([
    [reconciliationRefusalFixtures.discrepancyAlreadyResolved, 1],
    [reconciliationRefusalFixtures.discrepancyNotFound, 1],
    [reconciliationRefusalFixtures.discrepancyAttachmentLimit, 0],
  ])(
    'tells that the line was closed first only when it was (%#)',
    async ({ status, body }, told) => {
      server.use(http.post(RESOLVE_URL, () => HttpResponse.json(body, { status })));
      const onDone = vi.fn();
      const onOutdated = vi.fn();
      renderWithProviders(<ReconciliationProbe onDone={onDone} onOutdated={onOutdated} />);
      expect(await screen.findByText('open 1')).toBeInTheDocument();

      press('resolve');

      await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(/^error/));
      expect(onOutdated).toHaveBeenCalledTimes(told);
      expect(onDone).not.toHaveBeenCalled();
    },
  );

  it('reads them again once a recalculation starts, so that its run shows', async () => {
    const reads = countReads();
    renderWithProviders(<ReconciliationProbe />);
    expect(await screen.findByText('open 1')).toBeInTheDocument();

    press('recalculate');

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(/success$/));
    expect(reads).toEqual({ runs: 2, open: 2, overview: 2 });
  });

  it.each([
    ['resolve', RESOLVE_URL, reconciliationRefusalFixtures.discrepancyAlreadyResolved, 2],
    ['resolve', RESOLVE_URL, reconciliationRefusalFixtures.discrepancyNotFound, 2],
    ['resolve', RESOLVE_URL, reconciliationRefusalFixtures.discrepancyAttachmentLimit, 1],
    ['recalculate', RECALCULATE_URL, reconciliationRefusalFixtures.recalculationRunning, 2],
    ['recalculate', RECALCULATE_URL, reconciliationRefusalFixtures.ledgerIncidentOpen, 1],
    ['recalculate', RECALCULATE_URL, { status: 409, body: { code: EApiErrorCode.LedgerBusy } }, 1],
  ])('after %s is refused (%#), each list was read as often as expected', async (...row) => {
    const [command, url, { status, body }, expectedReads] = row;
    const reads = countReads();
    server.use(http.post(url, () => HttpResponse.json(body, { status })));
    renderWithProviders(<ReconciliationProbe />);
    expect(await screen.findByText('open 1')).toBeInTheDocument();

    press(command);

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(/error/));
    await waitFor(() => expect(reads.open).toBe(expectedReads));
    // Long enough for a read that should not happen to arrive.
    await pause(BEAT_MS * 2);
    expect(reads).toEqual({ runs: expectedReads, open: expectedReads, overview: expectedReads });
  });

  describe('watching a recalculation', () => {
    /** Answers `RUNNING` to the first two reads of the run, then `DONE`. */
    const serveRunThatStops = () => {
      const reads = { run: 0 };
      const running = findReconciliationRunDetailFixture(RUNNING_ID);
      const done = { ...recalculationRunDetailFixture, id: RUNNING_ID };
      server.use(
        http.get(RUN_URL, () => {
          reads.run += 1;
          return HttpResponse.json(reads.run > 2 ? done : running);
        }),
      );
      return reads;
    };

    it('reads the run again on the beat until it stops, then what it changed, and no more', async () => {
      const runReads = serveRunThatStops();
      const reads = countReads();
      renderWithProviders(<ReconciliationProbe refetchInterval={BEAT_MS} runId={RUNNING_ID} />);
      expect(await screen.findByText('run RUNNING')).toBeInTheDocument();

      expect(await screen.findByText('run DONE')).toBeInTheDocument();
      await waitFor(() => expect(reads).toEqual({ runs: 2, open: 2, overview: 2 }));
      // Two reads while it ran, the one that saw it stop, and one with everything else.
      await waitFor(() => expect(runReads.run).toBe(4));
      await pause(BEAT_MS * 5);
      expect(runReads.run).toBe(4);
      expect(reads).toEqual({ runs: 2, open: 2, overview: 2 });
    });

    it('reads a running run once when no beat is given', async () => {
      const runReads = serveRunThatStops();
      renderWithProviders(<ReconciliationProbe runId={RUNNING_ID} />);
      expect(await screen.findByText('run RUNNING')).toBeInTheDocument();

      await pause(BEAT_MS * 5);

      expect(runReads.run).toBe(1);
    });

    it('stops asking once the run is refused', async () => {
      let runReads = 0;
      server.use(
        http.get(RUN_URL, () => {
          runReads += 1;
          return runReads === 1
            ? HttpResponse.json(findReconciliationRunDetailFixture(RUNNING_ID))
            : HttpResponse.json({ code: EApiErrorCode.Forbidden }, { status: 403 });
        }),
      );
      renderWithProviders(<ReconciliationProbe refetchInterval={BEAT_MS} runId={RUNNING_ID} />);
      expect(await screen.findByText('run RUNNING')).toBeInTheDocument();

      await waitFor(() => expect(runReads).toBe(2));
      await pause(BEAT_MS * 5);

      expect(runReads).toBe(2);
    });
  });
});
