import { useState } from 'react';

import {
  EApiErrorCode,
  EPartnerImportColumn,
  EPartnerImportRowResult,
  EPartnerImportSource,
  EPartnerImportStatus,
} from '@finny/shared';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { delay, http, HttpResponse } from 'msw';

import { beginWorkingCompanyChange, makeQueryClient } from '@/lib';
import {
  partnerImportErrorRowFixture,
  partnerImportFixture,
  partnerImportPageFixture,
  partnerImportPendingRowPageFixture,
  partnerImportRowPageFixture,
  partnerPageFixture,
  renderWithProviders,
  server,
} from '@/test-utils';

import { PARTNER_IMPORT_POLL_MS, partnerImportPendingRowListOptions } from './queries';
import {
  useCreatePartnerImportMutation,
  usePartnerImportErrorRowsMutation,
  usePartnerImportPendingCountQuery,
  usePartnerImportPendingRowsQuery,
  usePartnerImportQuery,
  usePartnerImportRowsQuery,
  usePartnerImportsQuery,
} from './use-partner-imports';
import { usePartnersQuery } from './use-partner-list';

import type {
  IPartnerImport,
  IPartnerImportPendingRowQuery,
  IPartnerImportRowQuery,
} from '@finny/shared';
import type { JsonBodyType } from 'msw';

/** Counts the GETs to `path`, answering each with what `answer` gives for its number. */
const countGets = (path: string, answer: (count: number) => JsonBodyType): (() => number) => {
  let count = 0;
  server.use(
    http.get(path, () => {
      count += 1;
      return HttpResponse.json(answer(count));
    }),
  );
  return () => count;
};

const ImportProbe = () => {
  const { data } = usePartnerImportQuery(partnerImportFixture.id);
  const rows = usePartnerImportRowsQuery(data, {});
  const pending = usePartnerImportPendingCountQuery();
  return (
    <dl>
      <dt>status</dt>
      <dd>{data?.status}</dd>
      <dt>rows</dt>
      <dd>{rows.data?.items.length}</dd>
      <dt>pending</dt>
      <dd>{pending.data}</dd>
    </dl>
  );
};

/** Only the list of imports watches them: no page shows one on its own. */
const ListProbe = () => {
  const imports = usePartnerImportsQuery({});
  const pending = usePartnerImportPendingCountQuery();
  const partners = usePartnersQuery({});
  return (
    <>
      <p>{imports.data?.items[0]?.status}</p>
      <p>{`pending ${pending.data}`}</p>
      <p>{`partners ${partners.data?.meta.total}`}</p>
    </>
  );
};

const UploadProbe = () => {
  const imports = usePartnerImportsQuery({});
  const pending = usePartnerImportPendingCountQuery();
  const upload = useCreatePartnerImportMutation();
  const onClick = () =>
    upload.mutate({
      fileName: 'DanhBaDoiTac-MISA.xlsx',
      rows: [{ rowNumber: 1, cells: { [EPartnerImportColumn.Name]: 'Công ty CP In Hoa Sen' } }],
    });
  return (
    <>
      <p>{`imports ${imports.data?.meta.total}`}</p>
      <p>{`pending ${pending.data}`}</p>
      <button onClick={onClick} type="button">
        upload
      </button>
      <p role="status">{upload.isError ? 'failed' : 'not failed'}</p>
    </>
  );
};

const ErrorFileProbe = () => {
  const errorRows = usePartnerImportErrorRowsMutation();
  const onClick = () => errorRows.mutate(partnerImportFixture.id);
  return (
    <>
      <button onClick={onClick} type="button">
        error file
      </button>
      <p>{`rows ${errorRows.data?.length}`}</p>
    </>
  );
};

interface IPageViewProps {
  isPrevious: boolean;
  label: string;
  onNext: () => void;
}

/** A page of a list and the button to the next one, as a pager shows them. */
const PageView = ({ isPrevious, label, onNext }: IPageViewProps) => (
  <>
    <p>{label}</p>
    <p>{isPrevious ? 'previous page' : ''}</p>
    <button onClick={onNext} type="button">
      next
    </button>
  </>
);

const ImportPagesProbe = () => {
  const [page, setPage] = useState(1);
  const imports = usePartnerImportsQuery({ page });
  const onNext = () => setPage(2);
  const label = `page ${imports.data?.meta.page}`;
  return <PageView isPrevious={imports.isPlaceholderData} label={label} onNext={onNext} />;
};

const PendingPagesProbe = () => {
  const [filter, setFilter] = useState<IPartnerImportPendingRowQuery>({ page: 1 });
  const rows = usePartnerImportPendingRowsQuery(filter);
  const onNext = () => setFilter((shown) => ({ ...shown, page: 2 }));
  const onSync = () => setFilter({ page: 1, source: EPartnerImportSource.Sync });
  const label = rows.data ? `page ${rows.data.meta.page}` : 'nothing shown';
  return (
    <>
      <PageView isPrevious={rows.isPlaceholderData} label={label} onNext={onNext} />
      <button onClick={onSync} type="button">
        sync only
      </button>
    </>
  );
};

const otherImport = { ...partnerImportFixture, id: 'pi-9' };

interface IRowsShown {
  partnerImport: IPartnerImport;
  filter: IPartnerImportRowQuery;
}

const RowPagesProbe = () => {
  const [shown, setShown] = useState<IRowsShown>({
    partnerImport: partnerImportFixture,
    filter: { page: 1 },
  });
  const rows = usePartnerImportRowsQuery(shown.partnerImport, shown.filter);
  const onNext = () =>
    setShown(({ partnerImport, filter }) => ({ partnerImport, filter: { ...filter, page: 2 } }));
  const onErrors = () =>
    setShown(({ partnerImport }) => ({
      partnerImport,
      filter: { page: 1, result: EPartnerImportRowResult.Error },
    }));
  const onOther = () => setShown({ partnerImport: otherImport, filter: { page: 1 } });
  const label = rows.data
    ? `${rows.data.items[0]?.importId} page ${rows.data.meta.page}`
    : 'nothing shown';
  return (
    <>
      <PageView isPrevious={rows.isPlaceholderData} label={label} onNext={onNext} />
      <button onClick={onErrors} type="button">
        errors only
      </button>
      <button onClick={onOther} type="button">
        other import
      </button>
    </>
  );
};

/** The imports on two pages: the page shown, and the first page a watch keeps. */
const TwoListsProbe = () => {
  const shown = usePartnerImportsQuery({ page: 2 });
  const watched = usePartnerImportsQuery({ page: 1 });
  const partners = usePartnersQuery({});
  return (
    <>
      <p>{`shown ${shown.data?.items[0]?.status}`}</p>
      <p>{`watched ${watched.data?.items[0]?.status}`}</p>
      <p>{`partners ${partners.data?.meta.total}`}</p>
    </>
  );
};

/** The page asked for; any page but the first comes late. */
const askedPage = async (request: Request, isLate = false): Promise<number> => {
  const page = Number(new URL(request.url).searchParams.get('page'));
  if (page > 1 || isLate) {
    await delay(100);
  }
  return page;
};

/** A page whose total is the number of the read, so each read shows. */
const withTotal = <T extends { meta: { total: number } }>(page: T, total: number): T => ({
  ...page,
  meta: { ...page.meta, total },
});

/** The rows waiting as a page shows them: here only their total. */
const PendingRowsTotal = () => {
  const rows = usePartnerImportPendingRowsQuery({});
  return <p>{`rows ${rows.data?.meta.total}`}</p>;
};

/** The watch of the imports and the count of rows waiting; the rows themselves once opened. */
const StopProbe = () => {
  const imports = usePartnerImportsQuery({});
  const pending = usePartnerImportPendingCountQuery();
  const [isRowsShown, setRowsShown] = useState(false);
  const onShowRows = () => setRowsShown(true);
  return (
    <>
      <p>{imports.data?.items[0]?.status}</p>
      <p>{`pending ${pending.data}`}</p>
      <button onClick={onShowRows} type="button">
        rows
      </button>
      {isRowsShown ? <PendingRowsTotal /> : null}
    </>
  );
};

interface IImportServerState {
  status: EPartnerImportStatus;
  waiting: number;
}

interface IHeldRead {
  isAsked: boolean;
  onAsked: () => void;
  released: Promise<void>;
}

interface IStoppingImport {
  /**
   * Holds the next read of the rows waiting, answered as things stood when it was asked. Resolves
   * once it is asked.
   */
  holdNextRowsRead: () => Promise<void>;
  releaseRowsRead: () => void;
  /** The import stops, leaving two more rows waiting. */
  stop: () => void;
}

/** An import that runs with one row waiting until it is told to stop. */
const stoppingImport = (): IStoppingImport => {
  const state: IImportServerState = { status: EPartnerImportStatus.Processing, waiting: 1 };
  let held: IHeldRead | null = null;
  let release: (() => void) | null = null;
  server.use(
    http.get('*/partner-imports', () =>
      HttpResponse.json({
        ...partnerImportPageFixture,
        items: [{ ...partnerImportFixture, status: state.status }],
      }),
    ),
    http.get('*/partner-import-rows/pending', async () => {
      const answer = withTotal(partnerImportPendingRowPageFixture, state.waiting);
      if (held && !held.isAsked) {
        held.isAsked = true;
        held.onAsked();
        await held.released;
      }
      return HttpResponse.json(answer);
    }),
  );
  return {
    holdNextRowsRead: () =>
      new Promise<void>((onAsked) => {
        const released = new Promise<void>((resolve) => {
          release = resolve;
        });
        held = { isAsked: false, onAsked, released };
      }),
    releaseRowsRead: () => release?.(),
    stop: () => {
      state.status = EPartnerImportStatus.Completed;
      state.waiting = 3;
    },
  };
};

/** Long enough, in real time, for the reads a turn sends to be answered. */
const TURN_WAIT_MS = 50;

/** Lets `turns` turns of the reads that repeat go by, and their answers come back. */
const passTurns = async (turns: number): Promise<void> => {
  await act(async () => {
    vi.advanceTimersByTime(PARTNER_IMPORT_POLL_MS * turns);
    await delay(TURN_WAIT_MS);
  });
};

/** Answers the reads of the import with a running one, then with `next` from the second on. */
const answerRunningThen = (next: () => Response): (() => number) => {
  let count = 0;
  server.use(
    http.get('*/partner-imports/:id', () => {
      count += 1;
      return count === 1
        ? HttpResponse.json({ ...partnerImportFixture, status: EPartnerImportStatus.Processing })
        : next();
    }),
  );
  return () => count;
};

describe('partner import hooks', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('skips its turns while this tab moves its session to another company (FIN-01 NFR 11)', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    const reads = answerRunningThen(() =>
      HttpResponse.json({ ...partnerImportFixture, status: EPartnerImportStatus.Processing }),
    );
    renderWithProviders(<ImportProbe />);
    await screen.findByText(EPartnerImportStatus.Processing);

    const endChange = beginWorkingCompanyChange();
    try {
      await passTurns(2);
      expect(reads()).toBe(1);
    } finally {
      endChange();
    }
    await passTurns(1);

    expect(reads()).toBe(2);
    expect(screen.getByText(EPartnerImportStatus.Processing)).toBeInTheDocument();
  });

  it.each([
    ['stops after a refusal: another tab may have moved the session', 403, 2],
    ['goes on after a failure of the server', 500, 4],
  ])('reads a running import again, and %s', async (_case, status, readsAfterThreeTurns) => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    const reads = answerRunningThen(() =>
      HttpResponse.json({ code: EApiErrorCode.PermissionDenied }, { status }),
    );
    renderWithProviders(<ImportProbe />);
    await screen.findByText(EPartnerImportStatus.Processing);

    await passTurns(1);
    await passTurns(1);
    await passTurns(1);

    expect(reads()).toBe(readsAfterThreeTurns);
  });

  it('reads a running import again until it finishes, and only then reads what it wrote', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    const statuses = [EPartnerImportStatus.Processing, EPartnerImportStatus.Completed];
    countGets('*/partner-imports/:id', (count) => ({
      ...partnerImportFixture,
      status: statuses[Math.min(count, statuses.length) - 1],
    }));
    const rowReads = countGets('*/partner-imports/:id/rows', () => partnerImportRowPageFixture);
    const pendingReads = countGets(
      '*/partner-import-rows/pending',
      () => partnerImportPendingRowPageFixture,
    );

    renderWithProviders(<ImportProbe />);
    await screen.findByText(EPartnerImportStatus.Processing);
    await waitFor(() => expect(pendingReads()).toBe(1));
    const rowReadsWhileRunning = rowReads();
    act(() => {
      vi.advanceTimersByTime(PARTNER_IMPORT_POLL_MS);
    });

    await screen.findByText(EPartnerImportStatus.Completed);
    expect(rowReadsWhileRunning).toBe(0);
    await screen.findByText(String(partnerImportRowPageFixture.items.length));
    await waitFor(() => expect(pendingReads()).toBe(2));
  });

  it('reads the rows waiting and the partners again when an import of the list stops', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    const statuses = [EPartnerImportStatus.Processing, EPartnerImportStatus.Completed];
    countGets('*/partner-imports', (count) => ({
      ...partnerImportPageFixture,
      items: [{ ...partnerImportFixture, status: statuses[Math.min(count, statuses.length) - 1] }],
    }));
    countGets('*/partner-import-rows/pending', (count) =>
      withTotal(partnerImportPendingRowPageFixture, count),
    );
    countGets('*/partners', (count) => withTotal(partnerPageFixture, count));

    renderWithProviders(<ListProbe />);
    await screen.findByText(EPartnerImportStatus.Processing);
    await screen.findByText('pending 1');
    await screen.findByText('partners 1');
    act(() => {
      vi.advanceTimersByTime(PARTNER_IMPORT_POLL_MS);
    });

    await screen.findByText(EPartnerImportStatus.Completed);
    await screen.findByText('pending 2');
    await screen.findByText('partners 2');
  });

  it('reads again once when two lists show the same import stop', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    let status: EPartnerImportStatus = EPartnerImportStatus.Processing;
    server.use(
      http.get('*/partner-imports', async ({ request }) => {
        await askedPage(request);
        return HttpResponse.json({
          ...partnerImportPageFixture,
          items: [{ ...partnerImportFixture, status }],
        });
      }),
    );
    const partnerReads = countGets('*/partners', (count) => withTotal(partnerPageFixture, count));

    renderWithProviders(<TwoListsProbe />);
    await screen.findByText(`shown ${EPartnerImportStatus.Processing}`);
    await screen.findByText(`watched ${EPartnerImportStatus.Processing}`);
    await screen.findByText('partners 1');
    status = EPartnerImportStatus.Completed;
    act(() => {
      vi.advanceTimersByTime(PARTNER_IMPORT_POLL_MS);
    });

    // The first page answers at once and reads again; the page shown sees the stop later.
    await screen.findByText(`watched ${EPartnerImportStatus.Completed}`);
    await screen.findByText(`shown ${EPartnerImportStatus.Completed}`);
    await screen.findByText('partners 2');
    await act(async () => delay(200));
    expect(partnerReads()).toBe(2);
  });

  it('reads the count again when its read was asked before the import stopped', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    const importServer = stoppingImport();
    const { queryClient } = renderWithProviders(<StopProbe />);
    await screen.findByText(EPartnerImportStatus.Processing);
    await screen.findByText('pending 1');
    // A decision reads the count again: asked while the import runs, answered after it stops.
    const asked = importServer.holdNextRowsRead();
    void queryClient.invalidateQueries({
      queryKey: partnerImportPendingRowListOptions({ limit: 1 }).queryKey,
    });
    await asked;

    importServer.stop();
    act(() => {
      vi.advanceTimersByTime(PARTNER_IMPORT_POLL_MS);
    });

    await screen.findByText(EPartnerImportStatus.Completed);
    await screen.findByText('pending 3');
    importServer.releaseRowsRead();
    await act(async () => delay(50));
    expect(screen.getByText('pending 3')).toBeInTheDocument();
  });

  it('reads the rows waiting again when their first read was asked before the import stopped', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    const importServer = stoppingImport();
    renderWithProviders(<StopProbe />);
    await screen.findByText(EPartnerImportStatus.Processing);
    await screen.findByText('pending 1');
    // The rows are opened while the import runs; their first answer comes after it stops.
    const asked = importServer.holdNextRowsRead();
    fireEvent.click(screen.getByRole('button', { name: 'rows' }));
    await asked;

    importServer.stop();
    act(() => {
      vi.advanceTimersByTime(PARTNER_IMPORT_POLL_MS);
    });

    await screen.findByText('pending 3');
    importServer.releaseRowsRead();
    await screen.findByText('rows 3');
    await act(async () => delay(50));
    expect(screen.getByText('rows 3')).toBeInTheDocument();
  });

  it.each([
    [
      'gets no answer: it may have been saved, and have stopped, all the same',
      () => HttpResponse.json({}, { status: 503 }),
      /^failed$/,
    ],
    [
      'is taken: a short import may stop before the list shows it running',
      () => HttpResponse.json(partnerImportFixture, { status: 201 }),
      /^not failed$/,
    ],
  ])(
    'reads the imports and the rows waiting again when an upload %s',
    async (_case, answer, told) => {
      countGets('*/partner-imports', (count) => withTotal(partnerImportPageFixture, count));
      countGets('*/partner-import-rows/pending', (count) =>
        withTotal(partnerImportPendingRowPageFixture, count),
      );
      server.use(http.post('*/partner-imports', answer));

      renderWithProviders(<UploadProbe />);
      await screen.findByText('imports 1');
      await screen.findByText('pending 1');
      fireEvent.click(screen.getByRole('button', { name: 'upload' }));

      await screen.findByText('imports 2');
      await screen.findByText('pending 2');
      expect(screen.getByRole('status')).toHaveTextContent(told);
    },
  );

  it('reads nothing again when an upload is refused: no import was made', async () => {
    const importReads = countGets('*/partner-imports', () => partnerImportPageFixture);
    const pendingReads = countGets(
      '*/partner-import-rows/pending',
      () => partnerImportPendingRowPageFixture,
    );
    server.use(
      http.post('*/partner-imports', () =>
        HttpResponse.json({ code: EApiErrorCode.PartnerImportTooLarge }, { status: 413 }),
      ),
    );

    renderWithProviders(<UploadProbe />);
    await screen.findByText(/^imports \d/);
    await screen.findByText(/^pending \d/);
    fireEvent.click(screen.getByRole('button', { name: 'upload' }));

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(/^failed$/));
    await act(async () => delay(50));
    expect([importReads(), pendingReads()]).toEqual([1, 1]);
  });

  it('tells a failed upload before the imports are read again', async () => {
    let reads = 0;
    server.use(
      http.get('*/partner-imports', async () => {
        reads += 1;
        if (reads > 1) await delay('infinite');
        return HttpResponse.json(partnerImportPageFixture);
      }),
      http.post('*/partner-imports', () => HttpResponse.json({}, { status: 503 })),
    );

    renderWithProviders(<UploadProbe />);
    await screen.findByText(/^imports \d/);
    fireEvent.click(screen.getByRole('button', { name: 'upload' }));

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(/^failed$/));
    expect(reads).toBe(2);
  });

  it('reads the rows of the error file afresh each time it is asked for', async () => {
    const reads = countGets('*/partner-imports/:id/error-rows', (count) =>
      Array.from({ length: count }, () => partnerImportErrorRowFixture),
    );

    const { queryClient } = renderWithProviders(<ErrorFileProbe />);
    // The app keeps what it read for a minute; the error file must not.
    queryClient.setDefaultOptions(makeQueryClient().getDefaultOptions());
    fireEvent.click(screen.getByRole('button', { name: 'error file' }));
    await screen.findByText('rows 1');
    fireEvent.click(screen.getByRole('button', { name: 'error file' }));

    await screen.findByText('rows 2');
    expect(reads()).toBe(2);
  });

  it.each([
    ['imports', '*/partner-imports', partnerImportPageFixture, ImportPagesProbe],
    [
      'rows waiting',
      '*/partner-import-rows/pending',
      partnerImportPendingRowPageFixture,
      PendingPagesProbe,
    ],
  ] as const)('keeps the page of %s shown while the next one is read', async (...cases) => {
    const [, path, body, Probe] = cases;
    server.use(
      http.get(path, async ({ request }) => {
        const page = await askedPage(request);
        return HttpResponse.json({ ...body, meta: { ...body.meta, page } });
      }),
    );

    renderWithProviders(<Probe />);
    await screen.findByText('page 1');
    fireEvent.click(screen.getByRole('button', { name: 'next' }));

    expect(await screen.findByText('previous page')).toBeInTheDocument();
    expect(screen.getByText('page 1')).toBeInTheDocument();
    expect(await screen.findByText('page 2')).toBeInTheDocument();
  });

  it('shows no rows waiting of the old filter while another source is read', async () => {
    server.use(
      http.get('*/partner-import-rows/pending', async ({ request }) => {
        const page = await askedPage(request, new URL(request.url).searchParams.has('source'));
        const { meta } = partnerImportPendingRowPageFixture;
        return HttpResponse.json({
          ...partnerImportPendingRowPageFixture,
          meta: { ...meta, page },
        });
      }),
    );

    renderWithProviders(<PendingPagesProbe />);
    await screen.findByText('page 1');
    fireEvent.click(screen.getByRole('button', { name: 'next' }));
    await screen.findByText('page 2');
    fireEvent.click(screen.getByRole('button', { name: 'sync only' }));

    expect(await screen.findByText('nothing shown')).toBeInTheDocument();
    expect(await screen.findByText('page 1')).toBeInTheDocument();
  });

  it('keeps the rows shown while the next page is read, never under another result or import', async () => {
    server.use(
      http.get<{ id: string }>('*/partner-imports/:id/rows', async ({ params, request }) => {
        const isOtherList =
          params.id !== partnerImportFixture.id || new URL(request.url).searchParams.has('result');
        const page = await askedPage(request, isOtherList);
        return HttpResponse.json({
          ...partnerImportRowPageFixture,
          items: partnerImportRowPageFixture.items.map((row) => ({ ...row, importId: params.id })),
          meta: { ...partnerImportRowPageFixture.meta, page },
        });
      }),
    );

    renderWithProviders(<RowPagesProbe />);
    await screen.findByText('pi-1 page 1');
    fireEvent.click(screen.getByRole('button', { name: 'next' }));
    expect(await screen.findByText('previous page')).toBeInTheDocument();
    await screen.findByText('pi-1 page 2');
    fireEvent.click(screen.getByRole('button', { name: 'errors only' }));
    expect(await screen.findByText('nothing shown')).toBeInTheDocument();
    await screen.findByText('pi-1 page 1');
    fireEvent.click(screen.getByRole('button', { name: 'other import' }));

    expect(await screen.findByText('nothing shown')).toBeInTheDocument();
    expect(await screen.findByText('pi-9 page 1')).toBeInTheDocument();
  });
});
