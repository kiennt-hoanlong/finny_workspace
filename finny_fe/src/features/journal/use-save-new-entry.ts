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

/** Refused for the moment, whatever the draft is at: a save still under way may be the reason. */
const isBusy = (error: unknown): boolean =>
  hasErrorCode(error, EApiErrorCode.LedgerBusy, EApiErrorCode.RateLimited);

/**
 * The saves of the form of one new entry, which make one entry however many there are (UC 4.2, "Lưu
 * và ghi sổ" bước 6). They carry the same key: a save sent again, after an answer that never came
 * or a double click, is answered with the entry made the first time. Of another content by then, it
 * is saved over that draft, at the version this form left it at: what the same person changed in
 * another tab since is kept, and told (MSG-CHUNG-03), however often the form is sent.
 *
 * A save without an answer may still arrive, and must not undo a later one. The first of a form
 * names no version, so it goes over nothing; one that names a version is settled before the next.
 */
export const useSaveNewEntry = () => {
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());
  /** The last save over the draft that got no answer. */
  const unanswered = useRef<TSaveOver | null>(null);

  const send = async (input: ICreateJournalEntryInput): Promise<ISavedJournalEntry> =>
    createJournalEntry({ idempotencyKey, input });

  const saveOver = async (next: TSaveOver): Promise<ISavedJournalEntry> => {
    try {
      return await send(next);
    } catch (error) {
      if (!isRefused(error)) unanswered.current = next;
      throw error;
    }
  };

  /**
   * Sends a save without an answer again: it is carried out now, or it was before. Answers the
   * version it leaves the draft at.
   */
  const settle = async (last: TSaveOver): Promise<number> => {
    try {
      const { entry } = await send({ ...last, post: false });
      // No further than this save took it: another tab may have saved the draft before it was read.
      return Math.min(entry.version, last.replacesVersion + 1);
    } catch (error) {
      if (!isRefused(error) || isBusy(error)) throw error;
      return last.replacesVersion;
    }
  };

  const save = async (input: ICreateJournalEntryInput): Promise<ISavedJournalEntry> => {
    const { current: last } = unanswered;
    if (last !== null) return saveOver({ ...input, replacesVersion: await settle(last) });
    try {
      return await send(input);
    } catch (error) {
      if (!hasErrorCode(error, EApiErrorCode.JournalEntryAlreadyMade)) throw error;
      return saveOver({ ...input, replacesVersion: 0 });
    }
  };

  /** For the next entry of a form that stays open. */
  const startNext = (): void => {
    setIdempotencyKey(crypto.randomUUID());
    unanswered.current = null;
  };

  return { save, startNext };
};
