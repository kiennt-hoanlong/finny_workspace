import { useRef } from 'react';

import type { IUploadedStoredFile } from '@finny/shared';

/**
 * Stores the files of a form, each once: "Lưu" pressed again sends the id of the first time, so the
 * backend knows the save it already made (FIN-01 mục 6 dòng 7) and no copy is left in the store.
 */
export const useUploadOnce = (upload: (file: File) => Promise<IUploadedStoredFile>) => {
  const uploaded = useRef(new Map<File, string>());
  return async (file: File): Promise<string> => {
    const storedFileId = uploaded.current.get(file) ?? (await upload(file)).storedFileId;
    uploaded.current.set(file, storedFileId);
    return storedFileId;
  };
};
