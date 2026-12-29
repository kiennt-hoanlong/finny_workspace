import { JOURNAL_CANCEL_REASON_MAX_LENGTH } from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { readJournalIssues } from '@/features/journal';
import { useToast } from '@mindra-ui';

import { cancelEntrySchema } from '../form-schemas';
import { useCancelJournalEntryMutation } from '../hooks';
import { useCorrectionErrorText } from './use-correction-error-text';
import { useCorrectionIssueText } from './use-correction-issue-text';

import type { IJournalEntryDetail } from '@finny/shared';

import type { TCancelEntryValues } from '../form-schemas';

/**
 * "Hủy bút toán" (UC 4.5, QT-28): the entry keeps its number and leaves the books. Done, a toast
 * says so and the page, read again, shows it cancelled. Refused, as when its period was locked after
 * the check, the dialog says why and keeps the reason typed.
 */
export const useCancelEntryForm = (
  { id, version, ...entry }: Pick<IJournalEntryDetail, 'id' | 'version' | 'entryNumber'>,
  onCancelled: () => void,
) => {
  const entryNumber = entry.entryNumber ?? '';
  const { t } = useTranslation('journalAmend');
  const { showToast } = useToast();
  const sayError = useCorrectionErrorText('cancel');
  const sayIssue = useCorrectionIssueText({ correction: 'cancel', entryNumber });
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
          showToast(t('cancel.done', { entryNumber }));
          onCancelled();
        },
      },
    );
  });

  const reasonMessage = form.formState.errors.reason?.message;
  const [issue] = readJournalIssues(mutation.error);
  return {
    reasonInput: form.register('reason'),
    reasonText: reasonMessage
      ? t(reasonMessage, { max: JOURNAL_CANCEL_REASON_MAX_LENGTH })
      : undefined,
    submit,
    isPending: mutation.isPending,
    problem: issue ? sayIssue(issue) : sayError(mutation.error),
  };
};
