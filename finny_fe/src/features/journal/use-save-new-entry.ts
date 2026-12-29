import { useRef, useState } from 'react';

import { EApiErrorCode } from '@finny/shared';

import { hasErrorCode, isApiError } from '@/lib';

import { createJournalEntry } from './api';

import type { ICreateJournalEntryInput, ISavedJournalEntry } from '@finny/shared';

const SERVER_ERROR = 500;

/** A content sent to be saved over the draft the form has made, at a version of it. */
type TSaveOver = ICreateJournalEntryInput & { replacesVersion: number };

/** Nothing was written. After any other failure the save may have been carried out all the same. */
const isRefused = (error: unknown): boolean => isApiError(error) && error.status < SERVER_ERROR;

/**
 * The saves of the form of one new entry, which make one entry however many there are (UC 4.2, "Lưu
 * và ghi sổ" bước 6). They carry the same key: a save sent again, after an answer that never came
 * or a double click, is answered with the entry made the first time. Of another content by then, it
 * is saved over that draft, at the version this form left it at: what the same person changed in
 * another tab since is kept, and told (MSG-CHUNG-03), however often the form is sent.
 */
export const useSaveNewEntry = () => {
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());
  /** The last save over the draft without an answer: that version is there still, or the next. */
  const unanswered = useRef<TSaveOver | null>(null);

  const send = async (input: ICreateJournalEntryInput): Promise<ISavedJournalEntry> =>
    createJournalEntry({ idempotencyKey, input });

  /** The version this form left the draft at. A save without an answer is sent again to know. */
  const findOwnVersion = async (): Promise<number> => {
    const { current: last } = unanswered;
    if (last === null) return 0;
    try {
      const { entry } = await send({ ...last, post: false });
      return entry.version;
    } catch (error) {
      if (!isRefused(error)) throw error;
      return last.replacesVersion;
    }
  };

  const saveOver = async (input: ICreateJournalEntryInput): Promise<ISavedJournalEntry> => {
    const next = { ...input, replacesVersion: await findOwnVersion() };
    try {
      return await send(next);
    } catch (error) {
      if (!isRefused(error)) unanswered.current = next;
      throw error;
    }
  };

  /** Names no version at first: an older save, arriving after a newer one, must not undo it. */
  const save = async (input: ICreateJournalEntryInput): Promise<ISavedJournalEntry> => {
    try {
      return await send(input);
    } catch (error) {
      if (!hasErrorCode(error, EApiErrorCode.JournalEntryAlreadyMade)) throw error;
      return saveOver(input);
    }
  };

  /** For the next entry of a form that stays open. */
  const startNext = (): void => {
    setIdempotencyKey(crypto.randomUUID());
    unanswered.current = null;
  };

  return { save, startNext };
};
