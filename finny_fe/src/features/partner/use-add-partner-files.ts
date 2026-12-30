import { useEffect, useRef, useState } from 'react';

import { EApiErrorCode } from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useFieldArray, useForm } from 'react-hook-form';

import { findRepeatedFiles, isFileTooLarge, useKeptUploads } from '@/features/stored-file';
import { hasErrorCode, holdSessionUser, useIsMounted } from '@/lib';

import { addPartnerFilesFormSchema } from './schemas';
import { sendPartnerFiles } from './send-partner-files';
import {
  useAttachPartnerFileMutation,
  useUploadPartnerFileMutation,
} from './use-partner-attachments';
import { usePartnerToast } from './use-partner-toast';

import type { IPartnerFileDuplicate } from '@finny/shared';
import type { SubmitEventHandler } from 'react';

import type { TAddPartnerFilesFormValues, TAddPartnerFilesInput } from './schemas';
import type { ISentPartnerFiles, TDuplicateAnswer } from './send-partner-files';

/** What the last press of "Tải lên" left to say in the dialog. */
type TFilesProblems = Pick<ISentPartnerFiles, 'failures' | 'refusal'>;

const NO_PROBLEMS: TFilesProblems = { failures: new Map(), refusal: null };

/** "Tệp đã có trong kho tệp", asked in the middle of the sending, which waits for the answer. */
export interface IDuplicateQuestion {
  duplicate: IPartnerFileDuplicate;
  answer: (chosen: TDuplicateAnswer) => void;
}

interface IAddPartnerFilesOptions {
  partnerId: string;
  onClose: () => void;
}

/**
 * "Thêm tệp" (FIN-21 UC-05): the files chosen, what is said of each, and "Tải lên", which sends them
 * one after the other. The dialog closes once what could be sent is on the partner; a file that did
 * not go through keeps it open, with why, and only the files left are sent by the next press. Left
 * in the meantime, the sending goes on to its end and tells it, as every save does (FIN-01 mục 6 dòng
 * 19 g); a file the store has already is then left out, as nobody is there to be asked about it, or to
 * answer what was just asked.
 */
export const useAddPartnerFiles = ({ partnerId, onClose }: IAddPartnerFilesOptions) => {
  const toast = usePartnerToast();
  const isMounted = useIsMounted();
  const form = useForm<TAddPartnerFilesFormValues, unknown, TAddPartnerFilesInput>({
    resolver: zodResolver(addPartnerFilesFormSchema),
    defaultValues: { files: [] },
  });
  const { control, getValues } = form;
  const { fields, append, remove, replace } = useFieldArray({ control, name: 'files' });
  const { mutateAsync: uploadFile } = useUploadPartnerFileMutation();
  const { mutateAsync: attachFile } = useAttachPartnerFileMutation();
  const uploads = useKeptUploads(uploadFile);
  const [repeats, setRepeats] = useState<ReadonlyMap<File, File>>(new Map());
  const [problems, setProblems] = useState(NO_PROBLEMS);
  const [sendingFile, setSendingFile] = useState<File | null>(null);
  const [question, setQuestion] = useState<IDuplicateQuestion | null>(null);
  const listsRead = useRef(0);
  const waitingAnswer = useRef<IDuplicateQuestion['answer'] | null>(null);

  useEffect(() => () => waitingAnswer.current?.('skip'), []);

  /** The list just changed: its files are compared anew, and the last reading is the one shown. */
  const compareFiles = async (): Promise<void> => {
    listsRead.current += 1;
    const reading = listsRead.current;
    const found = await findRepeatedFiles(getValues('files').map(({ file }) => file));
    if (reading === listsRead.current) setRepeats(found);
  };

  const ask = async (duplicate: IPartnerFileDuplicate): Promise<TDuplicateAnswer> => {
    if (!isMounted()) return 'skip';
    return new Promise((resolve) => {
      const answer = (chosen: TDuplicateAnswer): void => {
        waitingAnswer.current = null;
        setQuestion(null);
        resolve(chosen);
      };
      waitingAnswer.current = answer;
      setQuestion({ duplicate, answer });
    });
  };

  const finish = (
    { attached, skipped, failures, refusal }: ISentPartnerFiles,
    sentCount: number,
  ): void => {
    if (!isMounted()) {
      if (attached.length > 0) {
        toast.showFilesAttached(attached.length, sentCount - attached.length);
      }
      return;
    }
    // The store let that upload go, or it is someone else's: the next press sends the file anew.
    [...failures].forEach(([file, error]) => {
      if (hasErrorCode(error, EApiErrorCode.PartnerFileNotAttachable)) uploads.forget(file);
    });
    const done = new Set([...attached, ...skipped]);
    const left = getValues('files').filter(({ file }) => !done.has(file));
    if (attached.length > 0) toast.showFilesAttached(attached.length, left.length);
    const isSettled = failures.size === 0 && refusal === null;
    if (isSettled && (attached.length > 0 || left.length === 0)) {
      onClose();
      return;
    }
    setProblems({ failures, refusal });
    replace(left);
    void compareFiles();
  };

  const send = async ({ files }: TAddPartnerFilesInput): Promise<void> => {
    setProblems(NO_PROBLEMS);
    const isSameUser = holdSessionUser();
    const repeated = await findRepeatedFiles(files.map(({ file }) => file));
    const sent = await sendPartnerFiles(
      files.filter(({ file }) => !isFileTooLarge(file) && !repeated.has(file)),
      {
        onStart: setSendingFile,
        upload: uploads.keep,
        ask,
        attach: async ({ category, note }, stored) =>
          attachFile({ partnerId, input: { category, note, ...stored } }),
        mayGoOn: isSameUser,
      },
    );
    setSendingFile(null);
    finish(sent, files.length);
  };
  const submit: SubmitEventHandler<HTMLFormElement> = (event) => {
    void form.handleSubmit(send)(event);
  };

  return {
    form,
    fields,
    /** For each file with the content of an earlier one: that one (FIN-21 UC-05 E6). */
    repeats,
    /** Why each file of the last press failed. */
    failures: problems.failures,
    /** What stopped the last press. */
    refusal: problems.refusal,
    isSending: form.formState.isSubmitting,
    /** The file on its way. */
    sendingFile,
    question,
    choose: (chosen: File[]): void => {
      const rows = chosen.map((file) => ({ file, category: '' as const, note: '' }));
      append(rows, { shouldFocus: false });
      void compareFiles();
    },
    drop: (place: number): void => {
      remove(place);
      void compareFiles();
    },
    submit,
  };
};
