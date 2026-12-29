import { useState } from 'react';

import { EApiErrorCode } from '@finny/shared';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';

import {
  journalEntryInputFixture,
  renderWithProviders,
  savedJournalEntryFixture,
  server,
} from '@/test-utils';

import { useUpdateJournalEntryMutation } from './hooks';

import type { IUpdateJournalEntryInput } from '@finny/shared';

interface IRefusal {
  status: number;
  code: EApiErrorCode;
}

/** Of one request: carried out and answered; carried out, its answer lost; lost itself; refused. */
type TFate = 'answered' | 'unanswered' | 'lost' | IRefusal;

/** The version the form of the draft was filled from. */
const FILLED_FROM = 4;

const CHANGED_BY_YOU: IRefusal = { status: 409, code: EApiErrorCode.JournalEntryChangedByYou };
const INVALID: IRefusal = { status: 422, code: EApiErrorCode.JournalEntryInvalid };
const FAILED: IRefusal = { status: 500, code: EApiErrorCode.Internal };

/** The route of a draft as the backend answers it. The requests after `fates` are answered. */
const serveDraft = (...fates: TFate[]) => {
  const books = {
    draft: { version: FILLED_FROM, description: 'Đã lưu', isPosted: false },
    writes: 0,
    sent: [] as IUpdateJournalEntryInput[],
  };

  /** Why it is refused; `null` once the draft holds what this save wants. */
  const carryOut = ({ version, description, post = false }: IUpdateJournalEntryInput) => {
    const { draft } = books;
    if (draft.version === version && !draft.isPosted) {
      books.draft = { version: version + 1, description, isPosted: post };
      books.writes += 1;
      return null;
    }
    const isSentAgain = draft.description === description && (post || !draft.isPosted);
    return isSentAgain ? null : CHANGED_BY_YOU;
  };

  server.use(
    http.put('*/journal-entries/je-1', async ({ request }) => {
      const fate = fates[books.sent.length] ?? 'answered';
      const save = (await request.json()) as IUpdateJournalEntryInput;
      books.sent.push(save);
      if (fate === 'lost') return HttpResponse.json({}, { status: 502 });
      const refusal = typeof fate === 'object' ? fate : carryOut(save);
      if (fate === 'unanswered') return HttpResponse.json({}, { status: 504 });
      if (refusal) return HttpResponse.json({ code: refusal.code }, { status: refusal.status });
      const entry = { ...savedJournalEntryFixture.entry, version: books.draft.version };
      return HttpResponse.json({ ...savedJournalEntryFixture, entry });
    }),
  );
  return books;
};

/** A form that was filled once: every save of it names the version it was filled from. */
const Probe = () => {
  const [saves, setSaves] = useState(0);
  const update = useUpdateJournalEntryMutation();
  const code = update.error && 'code' in update.error ? String(update.error.code) : '';
  return (
    <>
      {['A', 'B', 'A, ghi sổ', 'B, ghi sổ'].map((name) => {
        const [description = '', post] = name.split(', ');
        const input = { ...journalEntryInputFixture, description, version: FILLED_FROM };
        const onSave = () =>
          update.mutate(
            { id: 'je-1', input: post ? { ...input, post: true } : input },
            { onSettled: () => setSaves((count) => count + 1) },
          );
        return (
          <button key={name} onClick={onSave} type="button">
            {name}
          </button>
        );
      })}
      <p role="status">{`${saves}. ${update.status} ${code}`}</p>
    </>
  );
};

/** Saves the form with this description; answers how the save ended. */
const save = async (name: string): Promise<string> => {
  const status = screen.getByRole('status');
  const [before] = (status.textContent ?? '').split('.');
  fireEvent.click(screen.getByRole('button', { name }));
  await waitFor(() => expect(status).toHaveTextContent(`${Number(before) + 1}. `));
  return (status.textContent ?? '').replace(/^\d+\. /, '').trim();
};

const NO_ANSWER = `error ${EApiErrorCode.UpstreamUnavailable}`;
const CHANGED = `error ${EApiErrorCode.JournalEntryChangedByYou}`;

describe('useUpdateJournalEntryMutation, a form saved more than once', () => {
  it.each<[string, TFate]>([
    ['was carried out', 'unanswered'],
    ['never arrived', 'lost'],
  ])('saves what was changed since a save without an answer that %s', async (_what, fate) => {
    const books = serveDraft(fate);
    renderWithProviders(<Probe />);

    expect(await save('A')).toBe(NO_ANSWER);
    expect(await save('B, ghi sổ')).toBe('success');

    expect(books.draft).toEqual({ version: FILLED_FROM + 2, description: 'B', isPosted: true });
    expect(books.sent.slice(1)).toMatchObject([
      { description: 'A', version: FILLED_FROM },
      { description: 'B', version: FILLED_FROM + 1, post: true },
    ]);
  });

  it('does not post a content that the user has changed since', async () => {
    const books = serveDraft('lost');
    renderWithProviders(<Probe />);

    expect(await save('A, ghi sổ')).toBe(NO_ANSWER);
    expect(await save('B')).toBe('success');

    expect(books.draft).toEqual({ version: FILLED_FROM + 2, description: 'B', isPosted: false });
  });

  it.each([
    ['as a draft', 'A', false],
    ['to be posted', 'A, ghi sổ', true],
  ])('writes the same content once when it is sent again %s', async (_what, name, isPosted) => {
    const books = serveDraft('unanswered');
    renderWithProviders(<Probe />);

    expect(await save(name)).toBe(NO_ANSWER);
    expect(await save(name)).toBe('success');

    expect(books.draft).toEqual({ version: FILLED_FROM + 1, description: 'A', isPosted });
    expect(books.writes).toBe(1);
    expect(books.sent.map(({ version }) => version)).toEqual([FILLED_FROM, FILLED_FROM]);
  });

  it('tells that the draft was posted by a save whose answer never came', async () => {
    const books = serveDraft('unanswered');
    renderWithProviders(<Probe />);

    expect(await save('A, ghi sổ')).toBe(NO_ANSWER);
    expect(await save('B')).toBe(CHANGED);

    expect(books.draft).toMatchObject({ description: 'A', isPosted: true });
  });

  it('keeps what another tab changed meanwhile, however often it is sent', async () => {
    const books = serveDraft('unanswered');
    renderWithProviders(<Probe />);
    expect(await save('A')).toBe(NO_ANSWER);
    const inOtherTab = { version: FILLED_FROM + 2, description: 'Ở thẻ khác', isPosted: false };
    books.draft = inOtherTab;

    expect(await save('B')).toBe(CHANGED);
    expect(await save('B')).toBe(CHANGED);

    expect(books.draft).toEqual(inOtherTab);
  });

  it('sends nothing else while the save sent again gets no answer either', async () => {
    const books = serveDraft('lost', 'lost');
    renderWithProviders(<Probe />);
    expect(await save('A')).toBe(NO_ANSWER);

    expect(await save('B')).toBe(NO_ANSWER);
    expect(books.sent.map(({ description }) => description)).toEqual(['A', 'A']);

    expect(await save('B')).toBe('success');
    expect(books.draft).toMatchObject({ version: FILLED_FROM + 2, description: 'B' });
  });

  it.each<[string, TFate[], string[]]>([
    ['was refused: it is sent no more', [INVALID], ['A', 'B']],
    ['the server keeps failing on', [FAILED, FAILED], ['A', 'A', 'B']],
  ])('goes over the version it was filled from after a save that %s', async (_, fates, sent) => {
    const books = serveDraft(...fates);
    renderWithProviders(<Probe />);
    expect(await save('A')).toMatch(/^error /);

    expect(await save('B')).toBe('success');

    expect(books.sent.map(({ description }) => description)).toEqual(sent);
    expect(books.draft).toMatchObject({ version: FILLED_FROM + 1, description: 'B' });
  });
});
