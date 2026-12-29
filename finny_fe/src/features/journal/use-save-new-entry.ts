import { useRef, useState } from 'react';

import { EApiErrorCode } from '@finny/shared';

import { hasErrorCode, isApiError } from '@/lib';

import { createJournalEntry, updateJournalEntry } from './api';

import type { ICreateJournalEntryInput, ISavedJournalEntry } from '@finny/shared';

import type { IJournalEntryRef } from './types';

const SERVER_ERROR = 500;

/** The draft the key has made of another content, as the refusal names it. */
const readMadeDraft = (error: unknown): IJournalEntryRef | null => {
  if (!hasErrorCode(error, EApiErrorCode.JournalEntryAlreadyMade)) return null;
  const [id, version] = error.mentions;
  return id === undefined ? null : { id, version: Number(version) };
};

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
  /** The version the draft is at once every save of this form is carried out. */
  const ownVersion = useRef(0);

  const saveOver = async (
    made: IJournalEntryRef,
    { copiedFromEntryId: _source, copyKind: _kind, ...input }: ICreateJournalEntryInput,
  ): Promise<ISavedJournalEntry> => {
    const version = Math.min(made.version, ownVersion.current);
    try {
      return await updateJournalEntry({ id: made.id, input: { ...input, version } });
    } catch (error) {
      if (!isRefused(error)) ownVersion.current = version + 1;
      throw error;
    }
  };

  const save = async (input: ICreateJournalEntryInput): Promise<ISavedJournalEntry> => {
    try {
      return await createJournalEntry({ idempotencyKey, input });
    } catch (error) {
      const made = readMadeDraft(error);
      if (made === null) throw error;
      return saveOver(made, input);
    }
  };

  /** For the next entry of a form that stays open. */
  const startNext = (): void => {
    setIdempotencyKey(crypto.randomUUID());
    ownVersion.current = 0;
  };

  return { save, startNext };
};
