import { useState } from 'react';

import { EApiErrorCode } from '@finny/shared';

import { hasErrorCode } from '@/lib';

import { createJournalEntry } from './api';
import { useDraftSaves } from './use-draft-saves';

import type { ICreateJournalEntryInput, ISavedJournalEntry } from '@finny/shared';

/** What a draft is at once it is made. */
const FIRST_VERSION = 0;

/**
 * The saves of the form of one new entry, which make one entry however many there are (UC 4.2, "Lưu
 * và ghi sổ" bước 6). They carry the same key: a save sent again, after an answer that never came
 * or a double click, is answered with the entry made the first time. Of another content by then, it
 * is saved over that draft, at the version this form left it at: what the same person changed in
 * another tab since is kept, and told (MSG-CHUNG-03), however often the form is sent.
 *
 * The first save of a form names no version, so it goes over nothing should it arrive late; the ones
 * over the draft go in order (`useDraftSaves`).
 */
export const useSaveNewEntry = () => {
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());

  const send = async (input: ICreateJournalEntryInput): Promise<ISavedJournalEntry> =>
    createJournalEntry({ idempotencyKey, input });

  const { save: saveOver, hasUnanswered } = useDraftSaves<ICreateJournalEntryInput>(
    async ({ input, version }) => send({ ...input, replacesVersion: version }),
  );

  const save = async (input: ICreateJournalEntryInput): Promise<ISavedJournalEntry> => {
    if (hasUnanswered()) return saveOver(input, FIRST_VERSION);
    try {
      return await send(input);
    } catch (error) {
      if (!hasErrorCode(error, EApiErrorCode.JournalEntryAlreadyMade)) throw error;
      return saveOver(input, FIRST_VERSION);
    }
  };

  /** For the next entry of a form that stays open. */
  const startNext = (): void => setIdempotencyKey(crypto.randomUUID());

  return { save, startNext };
};
