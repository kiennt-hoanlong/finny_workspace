import { useRef } from 'react';

import type { IUploadedStoredFile } from '@finny/shared';

/**
 * How long a stored file is sent again by its id. Every night the backend drops the files nothing
 * took within 24 hours (FIN-21): a form left open that long uploads its file anew.
 */
const REUSE_MS = 12 * 60 * 60 * 1000;

interface IKept<TUploaded> {
  uploaded: TUploaded;
  at: number;
}

/**
 * Stores the files of a form, each once, and answers what the store said of each: a press of the
 * same button again gets the answer of the first time. `forget`: the backend no longer takes that
 * upload, so the next press sends the file anew.
 */
export const useKeptUploads = <TUploaded extends IUploadedStoredFile>(
  upload: (file: File) => Promise<TUploaded>,
) => {
  const kept = useRef(new Map<File, IKept<TUploaded>>());
  return {
    keep: async (file: File): Promise<TUploaded> => {
      const known = kept.current.get(file);
      if (known && Date.now() - known.at < REUSE_MS) return known.uploaded;
      const uploaded = await upload(file);
      kept.current.set(file, { uploaded, at: Date.now() });
      return uploaded;
    },
    forget: (file: File): void => {
      kept.current.delete(file);
    },
  };
};

/**
 * Stores the files of a form, each once: "Lưu" pressed again sends the id of the first time, so the
 * backend knows the save it already made (FIN-01 mục 6 dòng 7) and no copy is left in the store.
 */
export const useUploadOnce = (upload: (file: File) => Promise<IUploadedStoredFile>) => {
  const { keep } = useKeptUploads(upload);
  return async (file: File): Promise<string> => (await keep(file)).storedFileId;
};
