import { EApiErrorCode, IDEMPOTENCY_KEY_HEADER } from '@finny/shared';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';

import {
  generalJournalPageFixture,
  ledgerIntegrityIncidentFixture,
  misaExportCheckAccountsFixture,
  misaExportCheckNothingNewFixture,
  misaExportFixture,
  renderWithProviders,
  server,
} from '@/test-utils';

import {
  useCreateMisaExportMutation,
  useDownloadMisaExportMutation,
  useGeneralJournalQuery,
  useLedgerIntegrityQuery,
  useMisaExportCheckMutation,
} from './hooks';

const january = { periodId: 'ap-2027-01', onlyNew: false };
const december = { periodId: 'ap-2026-12', onlyNew: false };

const BookProbe = () => {
  const journal = useGeneralJournalQuery({ periodId: january.periodId });
  const integrity = useLedgerIntegrityQuery();
  const check = useMisaExportCheckMutation();
  const create = useCreateMisaExportMutation();
  const download = useDownloadMisaExportMutation();
  const made = create.data;
  return (
    <>
      <p>
        {journal.isSuccess ? `marked ${journal.data.meta.needsMisaReexportCount}` : 'no journal'}
      </p>
      <p>{`incidents ${integrity.data?.openIncidents.length}`}</p>
      <p>{`blockers ${check.data?.blockers.map(({ accountCode }) => accountCode).join(' ')}`}</p>
      <button onClick={() => check.mutate(january)} type="button">
        check
      </button>
      <button onClick={() => create.mutate(january)} type="button">
        export january
      </button>
      <button onClick={() => create.mutate(december)} type="button">
        export december
      </button>
      <button disabled={!made} onClick={() => made && download.mutate(made)} type="button">
        download
      </button>
      <p role="status">{`${create.status} ${create.submittedAt} ${made?.lineCount} ${made?.fileName}`}</p>
      <p>{`file ${download.status}`}</p>
    </>
  );
};

/** One more entry is marked "Cần xuất lại" each time the journal is read. */
const countJournalReads = () => {
  let reads = 0;
  server.use(
    http.get('*/general-journal', () => {
      reads += 1;
      const meta = { ...generalJournalPageFixture.meta, needsMisaReexportCount: reads };
      return HttpResponse.json({ ...generalJournalPageFixture, meta });
    }),
  );
  return () => reads;
};

const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const exportStatus = async (status: RegExp) =>
  waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(status));

describe('journal book hooks', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('sends an export again under the same key, and another export under another', async () => {
    const keys: (string | null)[] = [];
    server.use(
      http.post('*/misa-exports', ({ request }) => {
        keys.push(request.headers.get(IDEMPOTENCY_KEY_HEADER));
        // The first export was made, but its answer never arrived.
        return keys.length === 1
          ? HttpResponse.json({}, { status: 504 })
          : HttpResponse.json(misaExportFixture, { status: 201 });
      }),
    );
    renderWithProviders(<BookProbe />);

    press('export january');
    await exportStatus(/^error/);
    press('export january');
    await exportStatus(/^success/);
    press('export january');
    await waitFor(() => expect(keys).toHaveLength(3));
    press('export december');
    await waitFor(() => expect(keys).toHaveLength(4));

    const [first, second, third, fourth] = keys;
    expect(first).toBeTruthy();
    expect(second).toBe(first);
    expect(third).not.toBe(first);
    expect(fourth).not.toBe(third);
  });

  it('gives what the toast says, then saves the file of the export under its name', async () => {
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:file-1' }));
    const saved: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function recordClick(
      this: HTMLAnchorElement,
    ) {
      saved.push(this.download);
    });
    renderWithProviders(<BookProbe />);

    press('export january');
    await exportStatus(/12 MDR-01-2027-20270128-1530\.xlsx$/);
    press('download');

    expect(await screen.findByText('file success')).toBeInTheDocument();
    expect(saved).toEqual([misaExportFixture.fileName]);
  });

  it('reads the journal again once an export is made', async () => {
    countJournalReads();
    renderWithProviders(<BookProbe />);
    expect(await screen.findByText('marked 1')).toBeInTheDocument();

    press('export january');

    expect(await screen.findByText('marked 2')).toBeInTheDocument();
  });

  it.each<[name: string, status: number, code: EApiErrorCode | undefined, reads: number]>([
    ['the books changed meanwhile', 409, EApiErrorCode.MisaExportStale, 2],
    ['no entry is closed any more', 422, EApiErrorCode.MisaExportNothingToExport, 2],
    ['every entry is exported by now', 422, EApiErrorCode.MisaExportNothingNew, 2],
    ['no answer tells whether it was made', 504, undefined, 2],
    ['the check is asked again, and tells', 422, EApiErrorCode.MisaExportBlocked, 1],
    ['nothing was written', 500, EApiErrorCode.Internal, 1],
  ])('knows after an export that failed whether to read the journal: %s', async (...given) => {
    const [, status, code, expected] = given;
    const reads = countJournalReads();
    server.use(http.post('*/misa-exports', () => HttpResponse.json({ code }, { status })));
    renderWithProviders(<BookProbe />);
    expect(await screen.findByText('marked 1')).toBeInTheDocument();

    press('export january');

    await exportStatus(/^error/);
    expect(await screen.findByText(`marked ${expected}`)).toBeInTheDocument();
    expect(reads()).toBe(expected);
  });

  it.each([
    ['nothing stops the export', undefined, 1],
    ['every closed entry is exported already', misaExportCheckNothingNewFixture, 2],
  ])('reads the journal after a check only when %s', async (_, check, expected) => {
    const reads = countJournalReads();
    if (check) server.use(http.post('*/misa-exports/check', () => HttpResponse.json(check)));
    const { queryClient } = renderWithProviders(<BookProbe />);
    expect(await screen.findByText('marked 1')).toBeInTheDocument();

    press('check');

    // Neither check names an account.
    await screen.findByText('blockers');
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(reads()).toBe(expected);
  });

  it('tells what stops an export, and whether an incident is open', async () => {
    server.use(
      http.post('*/misa-exports/check', () => HttpResponse.json(misaExportCheckAccountsFixture)),
      http.get('*/ledger/integrity', () => HttpResponse.json(ledgerIntegrityIncidentFixture)),
    );
    renderWithProviders(<BookProbe />);

    press('check');

    expect(await screen.findByText('blockers 3386 221')).toBeInTheDocument();
    expect(await screen.findByText('incidents 1')).toBeInTheDocument();
  });
});
