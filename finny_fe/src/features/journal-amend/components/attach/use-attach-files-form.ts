import { useState } from 'react';

import {
  EApiErrorCode,
  EJournalAttachmentPurpose,
  JOURNAL_ATTACHMENT_REASON_MAX_LENGTH,
} from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { formatMonth, useAttachmentUploads } from '@/features/journal';
import { hasErrorCode } from '@/lib';
import { useToast } from '@mindra-ui';

import { attachFilesSchema } from '../../form-schemas';
import { useAttachJournalFilesMutation } from '../../hooks';
import { useCorrectionErrorText } from '../use-correction-error-text';

import type { IJournalEntryDetail } from '@finny/shared';
import type { SyntheticEvent } from 'react';

import type { TAttachFilesValues } from '../../form-schemas';

/**
 * "Đính kèm tệp" of a posted entry (UC 4.5, route 3.7): the files kept by the upload route, then
 * attached with the reason, as evidence. Done, a toast says so and the page, read again, lists them.
 */
export const useAttachFilesForm = (
  { id, version, entryNumber }: Pick<IJournalEntryDetail, 'id' | 'version' | 'entryNumber'>,
  onAttached: () => void,
) => {
  const { t } = useTranslation('journalAmend');
  const { showToast } = useToast();
  const sayError = useCorrectionErrorText();
  const mutation = useAttachJournalFilesMutation();
  const uploads = useAttachmentUploads();
  const [isTried, setTried] = useState(false);
  const form = useForm<TAttachFilesValues>({
    resolver: zodResolver(attachFilesSchema),
    defaultValues: { reason: '' },
  });

  const send = ({ reason }: TAttachFilesValues): void => {
    if (uploads.files.length === 0 || uploads.isUploading) return;
    const files = uploads.files.map(({ storedFileId }) => ({
      storedFileId,
      purpose: EJournalAttachmentPurpose.Evidence,
      fileCategory: null,
      note: null,
    }));
    mutation.mutate(
      { id, input: { version, reason, files } },
      {
        onSuccess: () => {
          showToast(t('attach.done', { entryNumber: entryNumber ?? '' }));
          onAttached();
        },
      },
    );
  };

  const getProblem = (): string | null => {
    const { error } = mutation;
    if (hasErrorCode(error, EApiErrorCode.AttachmentPeriodLocked)) {
      const period = error.mentions[0];
      return t('attach.periodLocked', { period: period ? formatMonth(`${period}-01`) : '' });
    }
    if (hasErrorCode(error, EApiErrorCode.AttachmentReasonRequired)) return null;
    return sayError(error);
  };

  const getReasonText = (): string | undefined => {
    const message = form.formState.errors.reason?.message;
    if (message) return t(message, { max: JOURNAL_ATTACHMENT_REASON_MAX_LENGTH });
    if (hasErrorCode(mutation.error, EApiErrorCode.AttachmentReasonRequired)) {
      return t('attach.reasonRequired');
    }
    return undefined;
  };

  /** "Đính kèm" says a missing file with a missing reason, not after it. */
  const submit = (event: SyntheticEvent<HTMLFormElement>): void => {
    setTried(true);
    void form.handleSubmit(send)(event);
  };

  return {
    uploads,
    reasonInput: form.register('reason'),
    reasonText: getReasonText(),
    filesText: isTried && uploads.files.length === 0 ? t('attach.filesRequired') : undefined,
    submit,
    isPending: mutation.isPending,
    isBusy: mutation.isPending || uploads.isUploading,
    problem: getProblem(),
  };
};
