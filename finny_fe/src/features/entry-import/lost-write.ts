import { EApiErrorCode } from '@finny/shared';

import { hasErrorCode, isAnswerLost } from '@/lib';

import { createEntryImport, getEntryImportById, reviewEntryImportCheck } from './api';

import type { ICreateEntryImportInput, IEntryImportDetail, IMadeEntryImport } from '@finny/shared';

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

/**
 * What the file of a check was made into, as "Lập bút toán Nháp" answers it to whoever pressed it.
 * `null`: nothing was made of the file, or somebody else did it.
 */
export const findMadeImport = async (
  input: ICreateEntryImportInput,
  userId: string | undefined,
): Promise<IMadeEntryImport | null> => {
  const { entryImportId } = await reviewEntryImportCheck(input);
  if (entryImportId === null) return null;
  const found = await getEntryImportById(entryImportId);
  if (found.createdBy.id !== userId) return null;
  const { id, fileName, entryCount, merged, skipped } = found;
  return { id, fileName, entryCount, mergedCount: merged.length, skippedCount: skipped.length };
};

/**
 * Sends "Lập bút toán Nháp", once. When no answer comes in time, the check says whether the drafts
 * were made all the same, and nothing is sent again.
 */
export const sendCreation = async (
  input: ICreateEntryImportInput,
  userId: string | undefined,
): Promise<IMadeEntryImport> => {
  try {
    return await createEntryImport(input);
  } catch (error) {
    if (!isAnswerLost(error)) throw error;
    // One that cannot be read either leaves the failure as it is.
    const made = await findMadeImport(input, userId).catch(() => null);
    if (made === null) throw error;
    return made;
  }
};
