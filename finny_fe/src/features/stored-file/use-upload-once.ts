import { useRef } from 'react';

import type { IUploadedStoredFile } from '@finny/shared';

/**
 * How long a stored file is sent again by its id. Every night the backend drops the files nothing
 * took within 24 hours (FIN-21): a form left open that long uploads its file anew.
 */
const REUSE_MS = 12 * 60 * 60 * 1000;

interface IUploaded {
  storedFileId: string;
  at: number;
}

/**
 * Stores the files of a form, each once: "Lưu" pressed again sends the id of the first time, so the
 * backend knows the save it already made (FIN-01 mục 6 dòng 7) and no copy is left in the store.
 */
export const useUploadOnce = (upload: (file: File) => Promise<IUploadedStoredFile>) => {
  const uploaded = useRef(new Map<File, IUploaded>());
  return async (file: File): Promise<string> => {
    const known = uploaded.current.get(file);
    if (known && Date.now() - known.at < REUSE_MS) return known.storedFileId;
    const { storedFileId } = await upload(file);
    uploaded.current.set(file, { storedFileId, at: Date.now() });
    return storedFileId;
  };
};
