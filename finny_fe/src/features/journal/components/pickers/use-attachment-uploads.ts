import { useState } from 'react';

import { EApiErrorCode, JOURNAL_ATTACHMENT_MAX_BYTES } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { getLostFile, isRefusedForItself } from '@/features/stored-file';
import { getErrorTextKey, holdSessionUser, isApiError, isConnectionLost } from '@/lib';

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

/** Where the files of a record that is no entry go, when it takes some kinds of files only. */
export interface IAttachmentRoute {
  upload: (file: File) => Promise<IUploadedJournalFile>;
  /** By its name: a file of another kind is left out before it is sent. */
  takes: (file: File) => boolean;
  /** Said of a file of another kind, or that is not what its name says (MSG-CHUNG-28, 27). */
  tellRefused: (code: EApiErrorCode, fileName: string) => string;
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
  /** Left out: the route of the entries, which takes files of any kind. */
  route?: IAttachmentRoute;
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
  /** A file of the last choice got no answer (MSG-CHUNG-35): it is to be chosen again. */
  isConnectionLost: boolean;
  /** Takes back what is said of the last choice, before another one. */
  dismissProblems: () => void;
  choose: (chosen: File[]) => void;
  remove: (storedFileId: string) => void;
  /** Back to an empty list, once the record is saved and the form stays open. */
  clear: () => void;
}

const tellTooLarge = (name: string, t: TFunction<'journal'>): string =>
  t('pickers.attachment.tooLarge', { name, size: MAX_MB });

/** Why a file is left out before it is sent; `null` for one to send. */
const findProblem = (
  file: File,
  t: TFunction<'journal'>,
  route: IAttachmentRoute | undefined,
): string | null => {
  if (route && !route.takes(file)) {
    return route.tellRefused(EApiErrorCode.UploadFileTypeNotAllowed, file.name);
  }
  return file.size > JOURNAL_ATTACHMENT_MAX_BYTES ? tellTooLarge(file.name, t) : null;
};

/** FIN-21 UC 4.5: 3a for a file the server finds too large, 3b by its code, 5a for the rest. */
const tellUploadError = (
  error: unknown,
  name: string,
  t: TFunction<'journal'>,
  route: IAttachmentRoute | undefined,
): string => {
  if (route && isRefusedForItself(error)) return route.tellRefused(error.code, name);
  if (isApiError(error, PAYLOAD_TOO_LARGE)) return tellTooLarge(name, t);
  const key = getErrorTextKey(error);
  return key === 'error.unexpected'
    ? t('pickers.attachment.uploadFailed')
    : t(key, { ns: 'common' });
};

/**
 * The files of an `AttachmentPicker`. A file chosen goes to the store at once, one after the
 * other, and joins the list when the store has it; the record takes the list when it is saved. A
 * file over 20 MB, of a kind the route does not take, or one more than the list takes, is left out
 * and said so.
 */
export const useAttachmentUploads = ({
  initialFiles = [],
  limit,
  route,
}: IAttachmentUploadsInput = {}): IAttachmentUploads => {
  const { t } = useTranslation('journal');
  const { mutateAsync: uploadJournalFile } = useUploadJournalFileMutation();
  const [files, setFiles] = useState(initialFiles);
  const [uploading, setUploading] = useState<IUploadingFile[]>([]);
  const [problems, setProblems] = useState<string[]>([]);
  const [isLost, setLost] = useState(false);

  const say = (sentences: string[]): void => {
    setProblems(sentences);
    setLost(false);
  };

  const send = async (key: string, file: File): Promise<void> => {
    try {
      const kept = await (route?.upload ?? uploadJournalFile)(file);
      // The store may answer with a file the list already has: it is listed once.
      setFiles((current) =>
        current.some((item) => item.storedFileId === kept.storedFileId)
          ? current
          : [...current, kept],
      );
    } catch (error) {
      if (isConnectionLost(error) || getLostFile(error)) {
        setLost(true);
        return;
      }
      const problem = tellUploadError(error, file.name, t, route);
      setProblems((current) => (current.includes(problem) ? current : [...current, problem]));
    } finally {
      setUploading((current) => current.filter((item) => item.key !== key));
    }
  };

  const choose = (chosen: File[]): void => {
    const refusals = chosen.flatMap((file) => findProblem(file, t, route) ?? []);
    const fitting = chosen.filter((file) => findProblem(file, t, route) === null);
    const room = limit ? Math.max(0, limit.count - files.length - uploading.length) : Infinity;
    const accepted = fitting.slice(0, room).map((file) => ({ key: crypto.randomUUID(), file }));
    // What is said is about this choice: the sentences of the one before go.
    say(limit && fitting.length > room ? [...refusals, limit.message] : refusals);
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
    isConnectionLost: isLost,
    dismissProblems: () => say([]),
    choose,
    remove: (storedFileId) => {
      setFiles((current) => current.filter((file) => file.storedFileId !== storedFileId));
      say([]);
    },
    clear: () => {
      setFiles([]);
      say([]);
    },
  };
};
