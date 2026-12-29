import { EApiErrorCode, IDEMPOTENCY_KEY_HEADER } from '@finny/shared';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';

import {
  employeeLookupFixture,
  journalEntryDetailFixture,
  journalEntryFixture,
  journalEntryInputFixture,
  nextDocumentNumberFixture,
  renderWithProviders,
  savedJournalEntryFixture,
  server,
} from '@/test-utils';

import {
  useCreateJournalEntryMutation,
  useEmployeeLookupQuery,
  useJournalEntryQuery,
  useNextDocumentNumberQuery,
  usePostJournalEntryMutation,
} from './hooks';
import { nextDocumentNumberOptions } from './queries';

const query = { documentTypeId: 'dt-pkt', documentDate: '2027-01-12' };

const EntryProbe = ({ isReady = true }: { isReady?: boolean }) => {
  const next = useNextDocumentNumberQuery(isReady ? query : null);
  const create = useCreateJournalEntryMutation();
  const post = usePostJournalEntryMutation();
  const onSave = () => create.mutate(journalEntryInputFixture);
  const onPost = () => post.mutate({ id: journalEntryFixture.id, version: 1 });
  return (
    <>
      <p>{next.isSuccess ? `next ${next.data.number}` : 'no number'}</p>
      <button onClick={onSave} type="button">
        save
      </button>
      <button onClick={onPost} type="button">
        post
      </button>
      <p role="status">{`${create.status} ${create.submittedAt} ${post.status}`}</p>
    </>
  );
};

/** Answers with one number more each time it is asked. */
const countNumberReads = () => {
  let reads = 0;
  server.use(
    http.get('*/journal-entries/next-document-number', () => {
      reads += 1;
      return HttpResponse.json({ ...nextDocumentNumberFixture, number: `PKT-${reads}` });
    }),
  );
  return () => reads;
};

const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

describe('journal entry hooks', () => {
  it('sends a save again under the same key, and the next entry under another', async () => {
    const keys: (string | null)[] = [];
    server.use(
      http.post('*/journal-entries', ({ request }) => {
        keys.push(request.headers.get(IDEMPOTENCY_KEY_HEADER));
        // The first save was carried out, but its answer never arrived.
        return keys.length === 1
          ? HttpResponse.json({}, { status: 504 })
          : HttpResponse.json(savedJournalEntryFixture, { status: 201 });
      }),
    );
    renderWithProviders(<EntryProbe />);

    press('save');
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(/^error/));
    press('save');
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(/^success/));
    press('save');
    await waitFor(() => expect(keys).toHaveLength(3));

    const [first, second, third] = keys;
    expect(first).toBeTruthy();
    expect(second).toBe(first);
    expect(third).not.toBe(first);
  });

  it('asks nothing until the form says enough', async () => {
    const reads = countNumberReads();
    renderWithProviders(<EntryProbe isReady={false} />);

    expect(await screen.findByText('no number')).toBeInTheDocument();
    expect(reads()).toBe(0);
  });

  it('reads the next number again once an entry is posted', async () => {
    countNumberReads();
    renderWithProviders(<EntryProbe />);
    expect(await screen.findByText('next PKT-1')).toBeInTheDocument();

    press('post');

    expect(await screen.findByText('next PKT-2')).toBeInTheDocument();
  });

  it.each([
    [EApiErrorCode.JournalEntryStale, 'next PKT-2'],
    [EApiErrorCode.JournalEntryChanged, 'next PKT-2'],
    [EApiErrorCode.LedgerBusy, 'next PKT-1'],
  ])('after a refusal %s the form shows %s', async (code, shown) => {
    const reads = countNumberReads();
    server.use(
      http.post('*/journal-entries/:id/post', () => HttpResponse.json({ code }, { status: 409 })),
    );
    renderWithProviders(<EntryProbe />);
    expect(await screen.findByText('next PKT-1')).toBeInTheDocument();

    press('post');

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(/error$/));
    expect(await screen.findByText(shown)).toBeInTheDocument();
    expect(reads()).toBe(shown === 'next PKT-1' ? 1 : 2);
  });

  it('leaves what is on screen once a draft was deleted, and has the next page read again', async () => {
    const reads = countNumberReads();
    server.use(
      http.post('*/journal-entries/:id/post', () =>
        HttpResponse.json({ code: EApiErrorCode.JournalEntryRemoved }, { status: 409 }),
      ),
    );
    const { queryClient } = renderWithProviders(<EntryProbe />);
    expect(await screen.findByText('next PKT-1')).toBeInTheDocument();

    press('post');

    const { queryKey } = nextDocumentNumberOptions(query);
    await waitFor(() => expect(queryClient.getQueryState(queryKey)?.isInvalidated).toBe(true));
    expect(reads()).toBe(1);
  });
});

const DetailProbe = ({ id, q = '' }: { id: string | null; q?: string }) => {
  const entry = useJournalEntryQuery(id);
  const employees = useEmployeeLookupQuery(q);
  const post = usePostJournalEntryMutation();
  const onPost = () => post.mutate({ id: journalEntryFixture.id, version: 1 });
  return (
    <>
      <p>{entry.isSuccess ? `entry v${entry.data.version}` : `entry ${entry.fetchStatus}`}</p>
      <p>{`employees ${employees.data?.length ?? employees.fetchStatus}`}</p>
      <button onClick={onPost} type="button">
        post
      </button>
    </>
  );
};

describe('reading one entry', () => {
  it('asks nothing until there is an id, or something typed', () => {
    renderWithProviders(<DetailProbe id={null} />);

    expect(screen.getByText('entry idle')).toBeInTheDocument();
    expect(screen.getByText('employees idle')).toBeInTheDocument();
  });

  it('finds the employees that match what is typed, spaces around it aside', async () => {
    renderWithProviders(<DetailProbe id={null} q=" an " />);

    expect(
      await screen.findByText(`employees ${employeeLookupFixture.length}`),
    ).toBeInTheDocument();
  });

  it('reads the entry again once it is posted', async () => {
    let { version } = journalEntryDetailFixture;
    server.use(
      http.get('*/journal-entries/:id', () => {
        const entry = { ...journalEntryDetailFixture, version };
        version += 1;
        return HttpResponse.json(entry);
      }),
    );
    renderWithProviders(<DetailProbe id={journalEntryFixture.id} />);
    expect(await screen.findByText('entry v1')).toBeInTheDocument();

    press('post');

    expect(await screen.findByText('entry v2')).toBeInTheDocument();
  });
});
