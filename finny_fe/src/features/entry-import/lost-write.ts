import { EApiErrorCode } from '@finny/shared';

import { hasErrorCode, isAnswerLost } from '@/lib';

import { getEntryImportById } from './api';

import type { IEntryImportDetail } from '@finny/shared';

/** What is there after a write on an import that got no answer; `unread`: that could not be told. */
type TFoundImport = IEntryImportDetail | 'deleted' | 'unread';

const findImport = async (id: string): Promise<TFoundImport> => {
  try {
    return await getEntryImportById(id);
  } catch (error) {
    // The write is what failed, and is what the caller tells.
    return hasErrorCode(error, EApiErrorCode.EntryImportNotFound) ? 'deleted' : 'unread';
  }
};

/** The import, when the write moved it one version on: `null` for one deleted or not read. */
export const readMovedImport = (
  found: TFoundImport,
  askedVersion: number,
): IEntryImportDetail | null =>
  typeof found === 'object' && found.version === askedVersion + 1 ? found : null;

/**
 * Sends a write on a whole import, once. When no answer comes in time, the import is read to find out
 * what became of it, and the write is never sent again (d10 i): `readAnswer` makes the answer of what
 * is there, `null` when that does not say that the write went through. The failure then stands.
 */
export const sendImportWrite = async <TAnswer>(
  id: string,
  send: () => Promise<TAnswer>,
  readAnswer: (found: TFoundImport) => TAnswer | null,
): Promise<TAnswer> => {
  try {
    return await send();
  } catch (error) {
    const answer = isAnswerLost(error) ? readAnswer(await findImport(id)) : null;
    if (answer === null) throw error;
    return answer;
  }
};
