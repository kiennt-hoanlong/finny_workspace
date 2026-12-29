import { useState } from 'react';

import { EApiErrorCode, IDEMPOTENCY_KEY_HEADER } from '@finny/shared';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';

import {
  journalEntryInputFixture,
  renderWithProviders,
  savedJournalEntryFixture,
  server,
} from '@/test-utils';

import { useCreateJournalEntryMutation } from './hooks';

import type { ICreateJournalEntryInput } from '@finny/shared';

/** Of one request: carried out and answered, carried out with its answer lost, or lost itself. */
type TFate = 'answered' | 'unanswered' | 'lost';

interface IServedDraft {
  key: string | null;
  version: number;
  description: string;
}

/**
 * The route of a new entry as the backend answers it, for one form and one entry. `fates` are those
 * of its requests in order; the ones after them are answered.
 */
const serveDraft = (...fates: TFate[]) => {
  const books: { draft: IServedDraft | null; bodies: ICreateJournalEntryInput[] } = {
    draft: null,
    bodies: [],
  };
  const refuse = (code: EApiErrorCode, mentions: string[]) =>
    HttpResponse.json({ code, mentions }, { status: 409 });
  const keep = (draft: IServedDraft) => {
    books.draft = draft;
    const entry = { ...savedJournalEntryFixture.entry, version: draft.version };
    return HttpResponse.json({ ...savedJournalEntryFixture, entry });
  };

  const carryOut = (key: string | null, body: ICreateJournalEntryInput) => {
    const { description, replacesVersion } = body;
    const { draft } = books;
    if (draft?.key !== key) return keep({ key, version: 0, description });
    if (draft.description === description) return keep(draft);
    if (replacesVersion === undefined) return refuse(EApiErrorCode.JournalEntryAlreadyMade, []);
    return replacesVersion === draft.version
      ? keep({ key, version: draft.version + 1, description })
      : refuse(EApiErrorCode.JournalEntryChangedByYou, ['', '2027-01-12T03:05:00.000Z']);
  };

  server.use(
    http.post('*/journal-entries', async ({ request }) => {
      const fate = fates[books.bodies.length] ?? 'answered';
      const body = (await request.json()) as ICreateJournalEntryInput;
      books.bodies.push(body);
      if (fate === 'lost') return HttpResponse.json({}, { status: 502 });
      const answer = carryOut(request.headers.get(IDEMPOTENCY_KEY_HEADER), body);
      return fate === 'answered' ? answer : HttpResponse.json({}, { status: 504 });
    }),
  );
  return books;
};

const Probe = () => {
  const [saves, setSaves] = useState(0);
  const create = useCreateJournalEntryMutation();
  const code = create.error && 'code' in create.error ? String(create.error.code) : '';
  return (
    <>
      {['A', 'B', 'C'].map((description) => {
        const onSave = () =>
          create.mutate(
            { ...journalEntryInputFixture, description, post: true },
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

const NO_ANSWER = `error ${EApiErrorCode.UpstreamUnavailable}`;
const CHANGED = `error ${EApiErrorCode.JournalEntryChangedByYou}`;

describe('useSaveNewEntry', () => {
  it('saves what was changed since over the draft whose answer never came', async () => {
    const books = serveDraft('unanswered');
    renderWithProviders(<Probe />);

    expect(await save('A')).toBe(NO_ANSWER);
    const key = books.draft?.key;
    expect(await save('B')).toBe('success');

    expect(books.draft).toEqual({ key, version: 1, description: 'B' });
  });

  it.each<[string, TFate]>([
    ['carried out', 'unanswered'],
    ['lost', 'lost'],
  ])('does it again after one of these got no answer, %s', async (_what, fate) => {
    const books = serveDraft('unanswered', 'answered', fate);
    renderWithProviders(<Probe />);

    expect(await save('A')).toBe(NO_ANSWER);
    expect(await save('B')).toBe(NO_ANSWER);
    expect(await save('C')).toBe('success');

    expect(books.draft).toMatchObject({ version: 2, description: 'C' });
    // Sent again to know the version alone: by now the user posts another content.
    const [asked, last] = books.bodies.slice(-2);
    expect(asked).toMatchObject({ description: 'B', post: false, replacesVersion: 0 });
    expect(last).toMatchObject({ description: 'C', post: true, replacesVersion: 1 });
  });

  it.each<[string, TFate[]]>([
    ['the draft was made', ['unanswered']],
    ['a save over it was lost', ['unanswered', 'answered', 'lost']],
  ])('keeps what another tab changed once %s, however often it is sent', async (_what, fates) => {
    const books = serveDraft(...fates);
    renderWithProviders(<Probe />);
    expect(await save('A')).toBe(NO_ANSWER);
    if (fates.length > 1) expect(await save('B')).toBe(NO_ANSWER);
    const { key = null } = books.draft ?? {};
    const inOtherTab = { key, version: 1, description: 'Ở thẻ khác' };
    books.draft = inOtherTab;

    expect(await save('C')).toBe(CHANGED);
    expect(await save('C')).toBe(CHANGED);

    expect(books.draft).toEqual(inOtherTab);
  });

  it('names no version while the key has made nothing, as far as it knows', async () => {
    const books = serveDraft('lost', 'lost');
    renderWithProviders(<Probe />);

    expect(await save('A')).toBe(NO_ANSWER);
    expect(await save('B')).toBe(NO_ANSWER);
    expect(await save('C')).toBe('success');

    expect(books.draft).toMatchObject({ version: 0, description: 'C' });
    // Either of the first two may still arrive: it must not go over the third.
    expect(books.bodies.map(({ replacesVersion }) => replacesVersion)).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
  });

  it('starts another entry once one is saved', async () => {
    const books = serveDraft('unanswered');
    renderWithProviders(<Probe />);
    await save('A');
    await save('B');
    const first = books.draft;

    expect(await save('C')).toBe('success');

    expect(books.draft).toMatchObject({ version: 0, description: 'C' });
    expect(books.draft?.key).not.toBe(first?.key);
  });
});
