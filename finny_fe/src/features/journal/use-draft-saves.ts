import { useRef } from 'react';

import { EApiErrorCode } from '@finny/shared';

import { hasErrorCode, isAnswerLost, isApiError } from '@/lib';

import type { ISavedJournalEntry } from '@finny/shared';

const SERVER_ERROR = 500;

interface ISavable {
  /** "Lưu và ghi sổ". */
  post?: boolean;
}

/** What a form saves, and the version of the draft it goes over. */
interface IDraftSave<TInput> {
  input: TInput;
  version: number;
}

/** Nothing was written. After any other failure the save may have been carried out all the same. */
const isRefused = (error: unknown): boolean => isApiError(error) && error.status < SERVER_ERROR;

/** Refused for the moment, whatever the draft is at: a save still under way may be the reason. */
const isBusy = (error: unknown): boolean =>
  hasErrorCode(error, EApiErrorCode.LedgerBusy, EApiErrorCode.RateLimited);

const contentOf = <TInput extends ISavable>({ post: _post, ...content }: TInput): string =>
  JSON.stringify(content);

/**
 * The saves of one form over one draft, as many as it takes to get an answer (UC 4.2 bước 8 to 10).
 *
 * A save without an answer may have been carried out, or may still arrive. The next one waits until
 * that is settled and goes over the version it leaves the draft at: it is neither undone by the one
 * before nor refused for what this very form has changed (MSG-CHUNG-03).
 */
export const useDraftSaves = <TInput extends ISavable>(
  send: (save: IDraftSave<TInput>) => Promise<ISavedJournalEntry>,
) => {
  /** The last save that got no answer. */
  const unanswered = useRef<IDraftSave<TInput> | null>(null);

  const carryOut = async (next: IDraftSave<TInput>): Promise<ISavedJournalEntry> => {
    try {
      const saved = await send(next);
      unanswered.current = null;
      return saved;
    } catch (error) {
      if (!isRefused(error)) unanswered.current = next;
      throw error;
    }
  };

  /**
   * Sends a save without an answer again: it is carried out now, or it was before. Answers the
   * version it leaves the draft at. One the server keeps failing on holds nothing up: what comes
   * next is told should the draft have moved all the same.
   */
  const settle = async ({ input, version }: IDraftSave<TInput>): Promise<number> => {
    try {
      const { entry } = await send({ input: { ...input, post: false }, version });
      // No further than this save took it: another tab may have saved the draft before it was read.
      return Math.min(entry.version, version + 1);
    } catch (error) {
      if (isAnswerLost(error) || isBusy(error)) throw error;
      return version;
    }
  };

  /** `version`: what the form knows the draft to be at, before any save of it was left unanswered. */
  const save = async (input: TInput, version: number): Promise<ISavedJournalEntry> => {
    const { current: last } = unanswered;
    if (last === null) return carryOut({ input, version });
    // FIN-01 mục 6 dòng 7: the same content sent again is answered as the first time, not written
    // a second one.
    const isSame = contentOf(last.input) === contentOf(input);
    return carryOut({ input, version: isSame ? last.version : await settle(last) });
  };

  const hasUnanswered = (): boolean => unanswered.current !== null;

  return { save, hasUnanswered };
};
