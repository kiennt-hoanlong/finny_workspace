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

interface IRefusal {
  status: number;
  code: EApiErrorCode;
}

/**
 * Of one request: carried out and answered; carried out with its answer lost; lost itself, or on its
 * way for long (`arrive`); refused whatever the draft is.
 */
type TFate = 'answered' | 'unanswered' | 'lost' | IRefusal;

interface IServedDraft {
  key: string | null;
  version: number;
  description: string;
}

interface ISentSave {
  key: string | null;
  body: ICreateJournalEntryInput;
}

interface IServedBooks {
  draft: IServedDraft | null;
  sent: ISentSave[];
  /** What another tab does between a save and the reading of its answer. */
  meanwhile: (() => void) | null;
}

const ALREADY_MADE: IRefusal = { status: 409, code: EApiErrorCode.JournalEntryAlreadyMade };
const CHANGED_BY_YOU: IRefusal = { status: 409, code: EApiErrorCode.JournalEntryChangedByYou };
const INVALID: IRefusal = { status: 422, code: EApiErrorCode.JournalEntryInvalid };

/**
 * The route of a new entry as the backend answers it, for one form and one entry. `fates` are those
 * of its requests in order; the ones after them are answered.
 */
const serveDraft = (...fates: TFate[]) => {
  const books: IServedBooks = { draft: null, sent: [], meanwhile: null };

  /** Why it is refused; `null` once the draft holds what this save wants. */
  const carryOut = ({ key, body }: ISentSave): IRefusal | null => {
    const { description, replacesVersion } = body;
    const { draft } = books;
    if (draft?.key !== key) {
      books.draft = { key, version: 0, description };
      return null;
    }
    if (draft.description === description) return null;
    if (replacesVersion === undefined) return ALREADY_MADE;
    if (replacesVersion !== draft.version) return CHANGED_BY_YOU;
    books.draft = { key, version: draft.version + 1, description };
    return null;
  };

  server.use(
    http.post('*/journal-entries', async ({ request }) => {
      const fate = fates[books.sent.length] ?? 'answered';
      const key = request.headers.get(IDEMPOTENCY_KEY_HEADER);
      const save = { key, body: (await request.json()) as ICreateJournalEntryInput };
      books.sent.push(save);
      if (fate === 'lost') return HttpResponse.json({}, { status: 502 });
      const refusal = typeof fate === 'object' ? fate : carryOut(save);
      if (fate === 'unanswered') return HttpResponse.json({}, { status: 504 });
      if (refusal) return HttpResponse.json({ code: refusal.code }, { status: refusal.status });
      books.meanwhile?.();
      const entry = { ...savedJournalEntryFixture.entry, version: books.draft?.version };
      return HttpResponse.json({ ...savedJournalEntryFixture, entry });
    }),
  );

  /** A request that was on its way for long is carried out at last. */
  const arrive = (index: number): void => {
    const save = books.sent[index];
    if (save) carryOut(save);
  };
  return { books, arrive };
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

/** "A" makes the draft and "B" goes over it, neither with an answer; `fate`: that of the latter. */
const loseTwoSaves = async (fate: TFate, ...fates: TFate[]) => {
  const served = serveDraft('unanswered', 'answered', fate, ...fates);
  renderWithProviders(<Probe />);
  expect(await save('A')).toBe(NO_ANSWER);
  expect(await save('B')).toBe(NO_ANSWER);
  expect(served.books.sent).toHaveLength(3);
  return served;
};

describe('useSaveNewEntry', () => {
  it('saves what was changed since over the draft whose answer never came', async () => {
    const { books } = serveDraft('unanswered');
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
    const { books } = await loseTwoSaves(fate);

    expect(await save('C')).toBe('success');

    expect(books.draft).toMatchObject({ version: 2, description: 'C' });
    // Sent again to have it behind, no more: by now the user posts another content.
    const [asked, last, ...others] = books.sent.slice(3).map(({ body }) => body);
    expect(asked).toMatchObject({ description: 'B', post: false, replacesVersion: 0 });
    expect(last).toMatchObject({ description: 'C', post: true, replacesVersion: 1 });
    expect(others).toEqual([]);
  });

  it.each<[string, string, boolean]>([
    ['the first content again', 'A', false],
    ['a third one', 'C', false],
    ['a third one, the draft deleted in another tab', 'C', true],
  ])('is not undone by an older save that arrives later: %s', async (_what, last, isDeleted) => {
    const { books, arrive } = await loseTwoSaves('lost');
    if (isDeleted) books.draft = null;

    expect(await save(last)).toBe('success');
    const { draft } = books;
    arrive(2);

    expect(draft?.description).toBe(last);
    expect(books.draft).toEqual(draft);
  });

  it('knows its version when the same content got no answer twice', async () => {
    const { books } = await loseTwoSaves('unanswered', 'unanswered');

    expect(await save('B')).toBe(NO_ANSWER);
    expect(await save('C')).toBe('success');

    expect(books.draft).toMatchObject({ version: 2, description: 'C' });
  });

  it.each<[string, TFate, string]>([
    ['gets no answer either', 'lost', NO_ANSWER],
    [
      'finds the books busy, maybe with the first one',
      { status: 409, code: EApiErrorCode.LedgerBusy },
      `error ${EApiErrorCode.LedgerBusy}`,
    ],
    [
      'is one request too many',
      { status: 429, code: EApiErrorCode.RateLimited },
      `error ${EApiErrorCode.RateLimited}`,
    ],
  ])('sends nothing else while the save sent again %s', async (_what, fate, outcome) => {
    const { books } = await loseTwoSaves('lost', fate);

    expect(await save('C')).toBe(outcome);
    const [again, ...others] = books.sent.slice(3).map(({ body }) => body.description);
    expect([again, others]).toEqual(['B', []]);
    expect(await save('C')).toBe('success');

    expect(books.draft).toMatchObject({ version: 2, description: 'C' });
  });

  it.each<[string, TFate]>([
    ['is refused', INVALID],
    ['only makes the server fail', { status: 500, code: EApiErrorCode.Internal }],
  ])('goes over the version it knew once the save sent again %s', async (_what, fate) => {
    const { books } = await loseTwoSaves('lost', fate);

    expect(await save('C')).toBe('success');

    expect(books.draft).toMatchObject({ version: 1, description: 'C' });
  });

  it('sends a save that was refused no more', async () => {
    const { books } = serveDraft('unanswered', 'answered', INVALID);
    renderWithProviders(<Probe />);

    expect(await save('A')).toBe(NO_ANSWER);
    expect(await save('B')).toBe(`error ${EApiErrorCode.JournalEntryInvalid}`);
    expect(await save('C')).toBe('success');

    expect(books.sent.map(({ body }) => body.description)).toEqual(['A', 'B', 'B', 'C', 'C']);
    expect(books.draft).toMatchObject({ version: 1, description: 'C' });
  });

  it.each<[string, TFate[]]>([
    ['the draft was made', ['unanswered']],
    ['a save over it was lost', ['unanswered', 'answered', 'lost']],
  ])('keeps what another tab changed once %s, however often it is sent', async (_what, fates) => {
    const { books } = serveDraft(...fates);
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

  it('keeps what another tab saves before the version is read', async () => {
    const { books } = await loseTwoSaves('unanswered');
    const { key = null } = books.draft ?? {};
    const inOtherTab = { key, version: 2, description: 'Ở thẻ khác' };
    books.meanwhile = () => {
      books.draft = inOtherTab;
    };

    expect(await save('C')).toBe(CHANGED);

    expect(books.draft).toEqual(inOtherTab);
  });

  it('names no version while the key has made nothing, as far as it knows', async () => {
    const { books } = serveDraft('lost', 'lost');
    renderWithProviders(<Probe />);

    expect(await save('A')).toBe(NO_ANSWER);
    expect(await save('B')).toBe(NO_ANSWER);
    expect(await save('C')).toBe('success');

    expect(books.draft).toMatchObject({ version: 0, description: 'C' });
    // Either of the first two may still arrive: it must not go over the third.
    expect(books.sent.map(({ body }) => body.replacesVersion)).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
  });

  it('starts another entry once one is saved', async () => {
    const { books } = await loseTwoSaves('unanswered');
    expect(await save('C')).toBe('success');
    const { draft: first, sent } = books;
    const count = sent.length;

    expect(await save('A')).toBe('success');

    expect(books.draft).toMatchObject({ version: 0, description: 'A' });
    expect(books.draft?.key).not.toBe(first?.key);
    expect(sent).toHaveLength(count + 1);
  });
});
