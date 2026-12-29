import { IDEMPOTENCY_KEY_HEADER } from '@finny/shared';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';

import { useJournalEntryQuery } from '@/features/journal';
import {
  amendJournalEntryInputFixture,
  journalAmendCheckFixture,
  journalAmendRefusalFixtures,
  lockedJournalAmendCheckFixture,
  orbisJournalEntryDetailFixture,
  renderWithProviders,
  reversedJournalEntryFixture,
  reverseJournalEntryInputFixture,
  server,
} from '@/test-utils';

import {
  useAmendCheckQuery,
  useAmendJournalEntryMutation,
  useJournalRevisionQuery,
  useJournalRevisionsQuery,
  useReverseJournalEntryMutation,
} from './hooks';

import type { JsonBodyType } from 'msw';

const { id } = orbisJournalEntryDetailFixture;
const laterReversal = { ...reverseJournalEntryInputFixture, postingDate: '2027-01-28' };

const AmendProbe = () => {
  const entry = useJournalEntryQuery(id);
  const check = useAmendCheckQuery(id, { enabled: false });
  const revisions = useJournalRevisionsQuery(id);
  const revision = useJournalRevisionQuery({ entryId: id, revisionNo: 1 });
  const amend = useAmendJournalEntryMutation();
  const reverse = useReverseJournalEntryMutation();
  return (
    <>
      <p>{`entry v${entry.data?.version}`}</p>
      <p>{`check ${check.status} ${check.data?.amend.allowed}`}</p>
      <p>{`revisions ${revisions.data?.length} ${revision.data?.after?.description}`}</p>
      <button
        type="button"
        onClick={() => {
          void check.refetch();
        }}
      >
        press amend
      </button>
      <button
        onClick={() => amend.mutate({ id, input: amendJournalEntryInputFixture })}
        type="button"
      >
        amend
      </button>
      <button
        onClick={() => reverse.mutate({ id, input: reverseJournalEntryInputFixture })}
        type="button"
      >
        reverse
      </button>
      <button onClick={() => reverse.mutate({ id, input: laterReversal })} type="button">
        reverse later
      </button>
      <p role="status">{`${reverse.status} ${reverse.data?.entry.entryNumber} ${amend.status}`}</p>
    </>
  );
};

/** The version of the entry goes up each time its page is read. */
const countEntryReads = () => {
  let reads = 0;
  server.use(
    http.get('*/journal-entries/:id', () => {
      reads += 1;
      return HttpResponse.json({ ...orbisJournalEntryDetailFixture, version: reads });
    }),
  );
  return () => reads;
};

const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const status = async (text: RegExp) =>
  waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(text));

describe('journal amend hooks', () => {
  it('asks what may be done only when a button is pressed, and each time it is', async () => {
    let checks = 0;
    server.use(
      http.get('*/journal-entries/:id/amend-check', () => {
        checks += 1;
        return HttpResponse.json(
          checks === 1 ? journalAmendCheckFixture : lockedJournalAmendCheckFixture,
        );
      }),
    );
    renderWithProviders(<AmendProbe />);
    expect(
      await screen.findByText('revisions 1 Doanh thu tư vấn Orbis theo HĐ 12/2026/ORB'),
    ).toBeInTheDocument();
    expect(screen.getByText('check pending undefined')).toBeInTheDocument();

    press('press amend');
    expect(await screen.findByText('check success true')).toBeInTheDocument();
    press('press amend');

    // Someone locked January meanwhile.
    expect(await screen.findByText('check success false')).toBeInTheDocument();
    expect(checks).toBe(2);
  });

  it('sends a reversal again under the same key, and another reversal under another', async () => {
    const keys: (string | null)[] = [];
    server.use(
      http.post('*/journal-entries/:id/reversal', ({ request }) => {
        keys.push(request.headers.get(IDEMPOTENCY_KEY_HEADER));
        // The reversal was made, but its answer never arrived.
        return keys.length === 1
          ? HttpResponse.json({}, { status: 504 })
          : HttpResponse.json(reversedJournalEntryFixture, { status: 201 });
      }),
    );
    renderWithProviders(<AmendProbe />);

    press('reverse');
    await status(/^error/);
    press('reverse');
    await status(/^success BT-2027-00006/);
    press('reverse');
    await waitFor(() => expect(keys).toHaveLength(3));
    press('reverse later');
    await waitFor(() => expect(keys).toHaveLength(4));

    const [first, second, third, fourth] = keys;
    expect(first).toBeTruthy();
    expect(second).toBe(first);
    expect(third).not.toBe(first);
    expect(fourth).not.toBe(third);
  });

  it('reads the entry again once it is amended', async () => {
    countEntryReads();
    renderWithProviders(<AmendProbe />);
    expect(await screen.findByText('entry v1')).toBeInTheDocument();

    press('amend');

    expect(await screen.findByText('entry v2')).toBeInTheDocument();
  });

  const answer = ({ status: code, body }: { status: number; body: JsonBodyType }) =>
    HttpResponse.json(body, { status: code });

  it.each([
    [
      'a blocker that came up meanwhile',
      () => answer(journalAmendRefusalFixtures.amendBlocked),
      'twice',
      2,
    ],
    ['an entry changed meanwhile', () => answer(journalAmendRefusalFixtures.changed), 'twice', 2],
    [
      'the same, in another tab of the user',
      () => answer(journalAmendRefusalFixtures.changedByYou),
      'twice',
      2,
    ],
    // It may have been amended all the same: the page does not go on showing it as it was.
    ['an answer that came too late', () => answer({ status: 504, body: {} }), 'twice', 2],
    ['a connection lost', () => HttpResponse.error(), 'twice', 2],
    ['a form sent as it was read', () => answer(journalAmendRefusalFixtures.noChange), 'once', 1],
  ])('after %s the entry is read %s', async (_case, refuse, _times, expected) => {
    const reads = countEntryReads();
    server.use(http.post('*/journal-entries/:id/amend', refuse));
    renderWithProviders(<AmendProbe />);
    expect(await screen.findByText('entry v1')).toBeInTheDocument();

    press('amend');

    await status(/error$/);
    await waitFor(() => expect(reads()).toBe(expected));
  });
});
