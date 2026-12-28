import { useState } from 'react';

import { JOURNAL_ATTACHMENT_MAX_BYTES } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { getErrorTextKey, holdSessionUser, isApiError } from '@/lib';

import { useUploadJournalFileMutation } from '../../hooks';

import type { IUploadedJournalFile } from '@finny/shared';
import type { TFunction } from 'i18next';

const BYTES_PER_MB = 1024 * 1024;
const MAX_MB = JOURNAL_ATTACHMENT_MAX_BYTES / BYTES_PER_MB;
/** HTTP 413: the proxy in front of the API refuses a body it finds too large, without a code. */
const PAYLOAD_TOO_LARGE = 413;

/** A file the store keeps, to attach when the record around the picker is saved. */
export interface IAttachmentFile {
  storedFileId: string;
  fileName: string;
  byteSize: number;
  /** Set by an upload: a file of the same content the company already keeps (FIN-21 QT-16). */
  duplicateOf?: IUploadedJournalFile['duplicateOf'];
}

export interface IAttachmentLimit {
  /** The most files the list takes. */
  count: number;
  /** Said when one more is chosen: each screen has its own sentence (UC 4.13 8d). */
  message: string;
}

/** A file on its way to the store. */
export interface IUploadingFile {
  /** Tells apart two files of the same name. */
  key: string;
  fileName: string;
}

interface IAttachmentUploadsInput {
  /** Files the record already has, when the picker opens on a saved one. */
  initialFiles?: IAttachmentFile[];
  limit?: IAttachmentLimit;
}

export interface IAttachmentUploads {
  /** Files kept so far, in the order they were chosen: what the save sends. */
  files: IAttachmentFile[];
  /** Files on their way to the store, in the order they go. */
  uploading: IUploadingFile[];
  /** A save now would leave these files out: keep the save button off. */
  isUploading: boolean;
  /** Why files of the last choice were left out, one sentence each. */
  problems: string[];
  choose: (chosen: File[]) => void;
  remove: (storedFileId: string) => void;
  /** Back to an empty list, once the record is saved and the form stays open. */
  clear: () => void;
}

const tellTooLarge = (name: string, t: TFunction<'journal'>): string =>
  t('pickers.attachment.tooLarge', { name, size: MAX_MB });

/** FIN-21 UC 4.5: 3a for a file the server finds too large, 3b by its code, 5a for the rest. */
const tellUploadError = (error: unknown, name: string, t: TFunction<'journal'>): string => {
  if (isApiError(error, PAYLOAD_TOO_LARGE)) return tellTooLarge(name, t);
  const key = getErrorTextKey(error);
  return key === 'error.unexpected'
    ? t('pickers.attachment.uploadFailed')
    : t(key, { ns: 'common' });
};

/**
 * The files of an `AttachmentPicker`. A file chosen goes to the store at once, one after the
 * other, and joins the list when the store has it; the record takes the list when it is saved. A
 * file over 20 MB, or one more than the list takes, is left out and said so.
 */
export const useAttachmentUploads = ({
  initialFiles = [],
  limit,
}: IAttachmentUploadsInput = {}): IAttachmentUploads => {
  const { t } = useTranslation('journal');
  const { mutateAsync } = useUploadJournalFileMutation();
  const [files, setFiles] = useState(initialFiles);
  const [uploading, setUploading] = useState<IUploadingFile[]>([]);
  const [problems, setProblems] = useState<string[]>([]);

  const send = async (key: string, file: File): Promise<void> => {
    try {
      const kept = await mutateAsync(file);
      // The store may answer with a file the list already has: it is listed once.
      setFiles((current) =>
        current.some((item) => item.storedFileId === kept.storedFileId)
          ? current
          : [...current, kept],
      );
    } catch (error) {
      const problem = tellUploadError(error, file.name, t);
      setProblems((current) => (current.includes(problem) ? current : [...current, problem]));
    } finally {
      setUploading((current) => current.filter((item) => item.key !== key));
    }
  };

  const choose = (chosen: File[]): void => {
    const fitting = chosen.filter((file) => file.size <= JOURNAL_ATTACHMENT_MAX_BYTES);
    const tooLarge = chosen.filter((file) => file.size > JOURNAL_ATTACHMENT_MAX_BYTES);
    const room = limit ? Math.max(0, limit.count - files.length - uploading.length) : Infinity;
    const accepted = fitting.slice(0, room).map((file) => ({ key: crypto.randomUUID(), file }));
    const refusals = tooLarge.map((file) => tellTooLarge(file.name, t));
    // What is said is about this choice: the sentences of the one before go.
    setProblems(limit && fitting.length > room ? [...refusals, limit.message] : refusals);
    setUploading((current) => [
      ...current,
      ...accepted.map(({ key, file }) => ({ key, fileName: file.name })),
    ]);
    const isSameUser = holdSessionUser();
    void accepted
      .reduce(async (earlier, { key, file }) => {
        await earlier;
        if (isSameUser()) await send(key, file);
      }, Promise.resolve())
      .then(() => {
        // What was left out because the user changed is on its way no more.
        if (!isSameUser()) setUploading([]);
      });
  };

  return {
    files,
    uploading,
    isUploading: uploading.length > 0,
    problems,
    choose,
    remove: (storedFileId) => {
      setFiles((current) => current.filter((file) => file.storedFileId !== storedFileId));
      setProblems([]);
    },
    clear: () => {
      setFiles([]);
      setProblems([]);
    },
  };
};
