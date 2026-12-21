import type { IAttachmentFile } from '../pickers';

const toIds = (files: IAttachmentFile[]): string =>
  files.map(({ storedFileId }) => storedFileId).join();

/** Whether the files on screen are other ones than the entry was opened with. */
export const haveFilesChanged = (
  files: IAttachmentFile[],
  initialFiles: IAttachmentFile[] = [],
): boolean => toIds(files) !== toIds(initialFiles);
