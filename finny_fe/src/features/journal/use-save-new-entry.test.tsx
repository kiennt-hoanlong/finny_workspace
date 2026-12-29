import { useState } from 'react';

import { EApiErrorCode, EJournalEntryCopyKind, IDEMPOTENCY_KEY_HEADER } from '@finny/shared';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';

import {
  journalEntryFixture,
  journalEntryInputFixture,
  renderWithProviders,
  savedJournalEntryFixture,
  server,
} from '@/test-utils';

import { useCreateJournalEntryMutation } from './hooks';

import type { ICreateJournalEntryInput, IUpdateJournalEntryInput } from '@finny/shared';

interface IServedDraft {
  key: string | null;
  version: number;
  description: string;
}

/**
 * The two routes of a draft as the backend answers them, for one form and one entry. The answers of
 * the first `lostAnswers` requests never arrive, though what they ask is done.
 */
const serveDraft = (lostAnswers: number) => {
  const books: { draft: IServedDraft | null; bodies: object[] } = { draft: null, bodies: [] };
  let answers = 0;
  const answer = () => {
    answers += 1;
    return answers <= lostAnswers
      ? HttpResponse.json({}, { status: 504 })
      : HttpResponse.json(savedJournalEntryFixture);
  };
  const refuse = (code: EApiErrorCode, mentions: string[]) =>
    HttpResponse.json({ code, mentions }, { status: 409 });

  server.use(
    http.post('*/journal-entries', async ({ request }) => {
      const key = request.headers.get(IDEMPOTENCY_KEY_HEADER);
      const { description } = (await request.json()) as ICreateJournalEntryInput;
      const { draft } = books;
      if (draft?.key !== key) {
        books.draft = { key, version: 0, description };
        return answer();
      }
      return draft.description === description
        ? answer()
        : refuse(EApiErrorCode.JournalEntryAlreadyMade, [
            journalEntryFixture.id,
            String(draft.version),
          ]);
    }),
    http.put(`*/journal-entries/${journalEntryFixture.id}`, async ({ request }) => {
      const body = (await request.json()) as IUpdateJournalEntryInput;
      const { draft } = books;
      if (draft?.version !== body.version) {
        return refuse(EApiErrorCode.JournalEntryChangedByYou, ['', '2027-01-12T03:05:00.000Z']);
      }
      books.bodies.push(body);
      books.draft = { ...draft, version: draft.version + 1, description: body.description };
      return answer();
    }),
  );
  return books;
};

const COPY = { copiedFromEntryId: 'je-0', copyKind: EJournalEntryCopyKind.Duplicate };

const Probe = () => {
  const [saves, setSaves] = useState(0);
  const create = useCreateJournalEntryMutation();
  const code = create.error && 'code' in create.error ? String(create.error.code) : '';
  return (
    <>
      {['A', 'B', 'C'].map((description) => {
        const onSave = () =>
          create.mutate(
            { ...journalEntryInputFixture, ...COPY, description },
            { onSettled: () => setSaves((count) => count + 1) },
          );
        return (
          <button key={description} onClick={onSave} type="button">
            {description}
          </button>
        );
      })}
      <p role="status">{`${saves}. ${create.status} ${code}`}</p>
    </>
  );
};

/** Saves the form with this description; answers how the save ended. */
const save = async (description: string): Promise<string> => {
  const status = screen.getByRole('status');
  const [before] = (status.textContent ?? '').split('.');
  fireEvent.click(screen.getByRole('button', { name: description }));
  await waitFor(() => expect(status).toHaveTextContent(`${Number(before) + 1}. `));
  return (status.textContent ?? '').replace(/^\d+\. /, '').trim();
};

const LOST = `error ${EApiErrorCode.UpstreamUnavailable}`;
const CHANGED = `error ${EApiErrorCode.JournalEntryChangedByYou}`;

describe('useSaveNewEntry', () => {
  it('saves what was changed since over the draft whose answer never came', async () => {
    const books = serveDraft(1);
    renderWithProviders(<Probe />);

    expect(await save('A')).toBe(LOST);
    const key = books.draft?.key;
    expect(await save('B')).toBe('success');

    expect(books.draft).toEqual({ key, version: 1, description: 'B' });
    // A saved draft already names what it is a copy of: the route that changes it takes neither.
    expect(books.bodies).toEqual([{ ...journalEntryInputFixture, description: 'B', version: 0 }]);
  });

  it('does it again when that answer never comes either', async () => {
    const books = serveDraft(2);
    renderWithProviders(<Probe />);

    expect(await save('A')).toBe(LOST);
    expect(await save('B')).toBe(LOST);
    expect(await save('C')).toBe('success');

    expect(books.draft).toMatchObject({ version: 2, description: 'C' });
  });

  it('keeps what was changed in another tab, however often it is sent', async () => {
    const books = serveDraft(1);
    renderWithProviders(<Probe />);
    expect(await save('A')).toBe(LOST);
    const { key = null } = books.draft ?? {};
    const inOtherTab = { key, version: 1, description: 'Ở thẻ khác' };
    books.draft = inOtherTab;

    expect(await save('B')).toBe(CHANGED);
    expect(await save('B')).toBe(CHANGED);

    expect(books.draft).toEqual(inOtherTab);
  });

  it('starts another entry once one is saved', async () => {
    const books = serveDraft(1);
    renderWithProviders(<Probe />);
    await save('A');
    await save('B');
    const first = books.draft;

    expect(await save('C')).toBe('success');

    expect(books.draft).toMatchObject({ version: 0, description: 'C' });
    expect(books.draft?.key).not.toBe(first?.key);
  });
});
