import { EApiErrorCode, JOURNAL_CANCEL_REASON_MAX_LENGTH } from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { readJournalIssues } from '@/features/journal';
import { hasErrorCode } from '@/lib';
import { useToast } from '@mindra-ui';

import { cancelEntrySchema } from '../form-schemas';
import { useCancelJournalEntryMutation } from '../hooks';
import { useCorrectionErrorText } from './use-correction-error-text';

import type { IJournalEntryDetail, IJournalIssue } from '@finny/shared';

import type { TCancelEntryValues } from '../form-schemas';

interface ICancelEntryFormOptions {
  onCancelled: () => void;
  /** The period was locked after the check: the lock box says so in place of the dialog. */
  onBlocked: (blockers: IJournalIssue[]) => void;
}

/**
 * "Hủy bút toán" (UC 4.5, QT-28): the entry keeps its number and leaves the books. Done, a toast
 * says so and the page, read again, shows it cancelled. Any other refusal stays in the dialog.
 */
export const useCancelEntryForm = (
  { id, version, entryNumber }: Pick<IJournalEntryDetail, 'id' | 'version' | 'entryNumber'>,
  { onCancelled, onBlocked }: ICancelEntryFormOptions,
) => {
  const { t } = useTranslation('journalAmend');
  const { showToast } = useToast();
  const sayError = useCorrectionErrorText('cancel');
  const mutation = useCancelJournalEntryMutation();
  const form = useForm<TCancelEntryValues>({
    resolver: zodResolver(cancelEntrySchema),
    defaultValues: { reason: '' },
  });

  const submit = form.handleSubmit(({ reason }) => {
    mutation.mutate(
      { id, input: { version, reason } },
      {
        onSuccess: () => {
          showToast(t('cancel.done', { entryNumber: entryNumber ?? '' }));
          onCancelled();
        },
        onError: (error) => {
          if (hasErrorCode(error, EApiErrorCode.JournalEntryAmendBlocked))
            onBlocked(readJournalIssues(error));
        },
      },
    );
  });

  const reasonMessage = form.formState.errors.reason?.message;
  const isBlocked = hasErrorCode(mutation.error, EApiErrorCode.JournalEntryAmendBlocked);
  return {
    reasonInput: form.register('reason'),
    reasonText: reasonMessage
      ? t(reasonMessage, { max: JOURNAL_CANCEL_REASON_MAX_LENGTH })
      : undefined,
    submit,
    isPending: mutation.isPending,
    problem: isBlocked ? null : sayError(mutation.error),
  };
};
