import { getLostFile } from '@/features/stored-file';
import { isConnectionLost } from '@/lib';

import { isAboutOneFile } from './attachment-format';

import type { IPartnerFileDuplicate, IUploadedPartnerFile } from '@finny/shared';

import type { TAddPartnerFilesInput } from './schemas';

/** The three buttons of "Tệp đã có trong kho tệp" (FIN-21 UC-05 A2). */
export type TDuplicateAnswer = 'reuse' | 'upload' | 'skip';

export type TChosenPartnerFile = TAddPartnerFilesInput['files'][number];

/** Which file of the store goes on the partner: the upload, or the one it is a copy of. */
export interface IStoredFileChoice {
  storedFileId: string;
  existingFileId: string | null;
}

interface ISendPartnerFilesSteps {
  /** The next file is on its way. */
  onStart: (file: File) => void;
  upload: (file: File) => Promise<IUploadedPartnerFile>;
  /** Asked for a file whose content the store has already. */
  ask: (duplicate: IPartnerFileDuplicate) => Promise<TDuplicateAnswer>;
  attach: (chosen: TChosenPartnerFile, stored: IStoredFileChoice) => Promise<unknown>;
  /** Asked before each file: `false` once this tab is open for someone else. */
  mayGoOn: () => boolean;
}

export interface ISentPartnerFiles {
  /** On the partner now. */
  attached: File[];
  /** "Bỏ qua tệp này": neither attached nor failed. */
  skipped: File[];
  /** Why each file that failed by itself did. */
  failures: ReadonlyMap<File, unknown>;
  /** What stopped the files after it: they were not sent. `null`: each was. */
  refusal: unknown;
}

/**
 * Sends the files of "Thêm tệp" one after the other, in the order chosen (FIN-21 UC-05 steps 4 to
 * 8). A file the store does not keep, or the partner holds already, leaves the others to go on; a
 * partner merged meanwhile, a right taken away or a connection lost stops them.
 */
export const sendPartnerFiles = async (
  chosen: readonly TChosenPartnerFile[],
  { onStart, upload, ask, attach, mayGoOn }: ISendPartnerFilesSteps,
): Promise<ISentPartnerFiles> => {
  const attached: File[] = [];
  const skipped: File[] = [];
  const failures = new Map<File, unknown>();
  let refusal: unknown = null;

  const sendOne = async (one: TChosenPartnerFile): Promise<void> => {
    const { storedFileId, duplicateOf } = await upload(one.file);
    const answer = duplicateOf ? await ask(duplicateOf) : 'upload';
    if (answer === 'skip') {
      skipped.push(one.file);
      return;
    }
    const existingFileId = answer === 'reuse' && duplicateOf ? duplicateOf.storedFileId : null;
    await attach(one, { storedFileId, existingFileId });
    attached.push(one.file);
  };

  await chosen.reduce(async (earlier, one) => {
    await earlier;
    if (refusal !== null || !mayGoOn()) return;
    onStart(one.file);
    try {
      await sendOne(one);
    } catch (error) {
      if (isAboutOneFile(error)) failures.set(one.file, error);
      else refusal = error;
    }
  }, Promise.resolve());

  return { attached, skipped, failures, refusal };
};

/** No answer came: MSG-CHUNG-35, and the files are sent again by "Tải lại". */
export const isSendingLost = (error: unknown): boolean =>
  getLostFile(error) !== null || isConnectionLost(error);
