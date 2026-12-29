import { ECashFlowClassification, ECashFlowSkipReason } from '@finny/shared';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';

import { useAccountingOverviewQuery, useJournalEntryQuery } from '@/features/journal';
import {
  accountingOverviewFixture,
  bulkAssignCashFlowInputFixture,
  bulkAssignCashFlowResultFixture,
  cashFlowIndicatorFixtures,
  cashFlowLinePageFixture,
  cashFlowRefusalFixtures,
  journalEntryDetailFixture,
  renderWithProviders,
  server,
  splitCashFlowLineInputFixture,
  supplierCashFlowLineFixture,
  unclassifiedCashFlowLineFixture,
} from '@/test-utils';

import {
  useBulkAssignCashFlowMutation,
  useCashFlowLineQuery,
  useCashFlowLinesQuery,
  useSplitCashFlowLineMutation,
  useUpdateCashFlowLineMutation,
} from './hooks';

const january = { periodId: ['ap-2027-01'] };
const update = {
  version: 1,
  classification: ECashFlowClassification.Classified,
  indicatorId: cashFlowIndicatorFixtures.otherPaid.id,
  reason: null,
};

/** What the screens are told once a change is saved. */
const onDone = vi.fn<(told: string) => void>();

const CashFlowProbe = () => {
  const lines = useCashFlowLinesQuery(january);
  const line = useCashFlowLineQuery(supplierCashFlowLineFixture.id);
  const entry = useJournalEntryQuery(journalEntryDetailFixture.id);
  useAccountingOverviewQuery();
  const change = useUpdateCashFlowLineMutation({ onDone: () => onDone('changed') });
  const split = useSplitCashFlowLineMutation({ onDone: () => onDone('split') });
  const assign = useBulkAssignCashFlowMutation({
    onDone: ({ updated, skipped }) => onDone(`${updated.length} set, ${skipped.length} left`),
  });
  return (
    <>
      <p>{`unclassified ${lines.data?.meta.unclassified.count}`}</p>
      <p>{`parts ${line.data?.group.parts.length}`}</p>
      <p>{`entry v${entry.data?.version}`}</p>
      <button
        onClick={() => change.mutate({ id: unclassifiedCashFlowLineFixture.id, input: update })}
        type="button"
      >
        set 07
      </button>
      <button
        type="button"
        onClick={() =>
          split.mutate({ id: supplierCashFlowLineFixture.id, input: splitCashFlowLineInputFixture })
        }
      >
        split
      </button>
      <button onClick={() => assign.mutate(bulkAssignCashFlowInputFixture)} type="button">
        assign
      </button>
      <p role="status">{`${change.status} ${split.status} ${assign.data?.skipped.length}`}</p>
    </>
  );
};

/**
 * The lines still to classify go down by one each time the list is read; the version of the entry
 * goes up each time its page is.
 */
const countListReads = () => {
  let reads = 0;
  let entryReads = 0;
  server.use(
    http.get('*/cash-flow-lines', () => {
      reads += 1;
      const unclassified = { count: 3 - reads, amount: 5_000_000 };
      return HttpResponse.json({
        ...cashFlowLinePageFixture,
        meta: { ...cashFlowLinePageFixture.meta, unclassified },
      });
    }),
    http.get('*/journal-entries/:id', () => {
      entryReads += 1;
      return HttpResponse.json({ ...journalEntryDetailFixture, version: entryReads });
    }),
  );
  return () => reads;
};

/** How many times the overview, where the period cell reads "Đã khóa" from, has been read. */
const countOverviewReads = () => {
  let reads = 0;
  server.use(
    http.get('*/accounting/overview', () => {
      reads += 1;
      return HttpResponse.json(accountingOverviewFixture);
    }),
  );
  return () => reads;
};

const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const status = async (text: RegExp) =>
  waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(text));

describe('cash flow hooks', () => {
  beforeEach(() => onDone.mockClear());

  it('reads the lines, and the page of an entry, again once an indicator is set', async () => {
    countListReads();
    renderWithProviders(<CashFlowProbe />);
    expect(await screen.findByText('unclassified 2')).toBeInTheDocument();
    expect(await screen.findByText('parts 1')).toBeInTheDocument();
    expect(await screen.findByText('entry v1')).toBeInTheDocument();

    press('set 07');

    expect(await screen.findByText('unclassified 1')).toBeInTheDocument();
    expect(await screen.findByText('entry v2')).toBeInTheDocument();
  });

  it('tells how many lines a bulk assignment left', async () => {
    renderWithProviders(<CashFlowProbe />);

    press('assign');

    await status(/ 1$/);
    await waitFor(() => expect(onDone.mock.calls).toEqual([['4 set, 1 left']]));
  });

  it.each([
    ['set 07', 'changed'],
    ['split', 'split'],
    ['assign', '4 set, 1 left'],
  ])('"%s" is told once the lines are read again, even on a screen left', async (button, told) => {
    const reread = Promise.withResolvers<undefined>();
    let reads = 0;
    server.use(
      http.get('*/cash-flow-lines', async () => {
        reads += 1;
        if (reads > 1) await reread.promise;
        return HttpResponse.json(cashFlowLinePageFixture);
      }),
    );
    const { unmount } = renderWithProviders(<CashFlowProbe />);
    expect(await screen.findByText('unclassified 1')).toBeInTheDocument();

    press(button);
    await waitFor(() => expect(reads).toBe(2));
    expect(onDone).not.toHaveBeenCalled();

    unmount();
    await waitFor(() => expect(onDone.mock.calls).toEqual([[told]]));
    reread.resolve(undefined);
  });

  it.each([
    ['a line changed meanwhile', cashFlowRefusalFixtures.lineStale, 2],
    ['a line changed in another tab', cashFlowRefusalFixtures.lineChangedByYou, 2],
    ['an entry amended meanwhile', cashFlowRefusalFixtures.entryChanged, 2],
    ['an entry amended in another tab', cashFlowRefusalFixtures.entryChangedByYou, 2],
    ['a period locked meanwhile', cashFlowRefusalFixtures.periodLocked, 2],
    ['parts that do not add up', cashFlowRefusalFixtures.splitMismatch, 1],
  ])('reads the lines again when they are out of date: %s', async (_case, refusal, expected) => {
    const { status: code, body } = refusal;
    const reads = countListReads();
    server.use(
      http.post('*/cash-flow-lines/:id/split', () => HttpResponse.json(body, { status: code })),
    );
    renderWithProviders(<CashFlowProbe />);
    expect(await screen.findByText('unclassified 2')).toBeInTheDocument();

    press('split');

    await status(/^idle error/);
    await waitFor(() => expect(reads()).toBe(expected));
  });

  it('reads the overview again once a change finds the period locked', async () => {
    const overviewReads = countOverviewReads();
    const { status: code, body } = cashFlowRefusalFixtures.periodLocked;
    server.use(
      http.patch('*/cash-flow-lines/:id', () => HttpResponse.json(body, { status: code })),
    );
    renderWithProviders(<CashFlowProbe />);
    await waitFor(() => expect(overviewReads()).toBe(1));

    press('set 07');

    await status(/^error/);
    await waitFor(() => expect(overviewReads()).toBe(2));
  });

  it('reads the overview again when a bulk assignment skipped a locked line', async () => {
    const overviewReads = countOverviewReads();
    renderWithProviders(<CashFlowProbe />);
    await waitFor(() => expect(overviewReads()).toBe(1));
    expect(bulkAssignCashFlowResultFixture.skipped.map(({ reason }) => reason)).toContain(
      ECashFlowSkipReason.PeriodLocked,
    );

    press('assign');

    await status(/ 1$/);
    await waitFor(() => expect(overviewReads()).toBe(2));
  });

  it('leaves the overview alone after a change that went through', async () => {
    const overviewReads = countOverviewReads();
    renderWithProviders(<CashFlowProbe />);
    await waitFor(() => expect(overviewReads()).toBe(1));

    press('set 07');

    await status(/^success/);
    expect(overviewReads()).toBe(1);
  });
});
