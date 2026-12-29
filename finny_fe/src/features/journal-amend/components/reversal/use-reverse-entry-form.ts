import { EApiErrorCode, JOURNAL_REVERSAL_BASIS_MAX_LENGTH } from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import {
  readJournalIssues,
  useAttachmentUploads,
  useNextDocumentNumberQuery,
} from '@/features/journal';
import { hasErrorCode } from '@/lib';
import { formatIsoAsVnDate, formatVnNumber, readIsoDate, useToast } from '@mindra-ui';

import { createReverseEntrySchema } from '../../form-schemas';
import { useReverseJournalEntryMutation } from '../../hooks';
import { useReversalRefusal } from './use-reversal-refusal';

import type { IJournalEntryDetail, IJournalIssue } from '@finny/shared';
import type { SyntheticEvent } from 'react';

import type { TReverseEntryValues } from '../../form-schemas';
import type { TReversalFieldTexts } from './use-reversal-refusal';

interface IReverseEntryFormOptions {
  onReversed: () => void;
  /** The entry can no longer be reversed: the lock box says so in place of the dialog. */
  onBlocked: (blockers: IJournalIssue[]) => void;
}

/**
 * "Ghi đảo" (UC 4.5 luồng ghi đảo, QT-21): the posting date, the basis, its files and, when no
 * numbering rule is in force on that date, the document number (M-19). Done, a toast names both
 * entries and the page of the original, read again, shows it reversed. Any other refusal stays in
 * the dialog with what was typed.
 */
export const useReverseEntryForm = (
  entry: IJournalEntryDetail,
  { onReversed, onBlocked }: IReverseEntryFormOptions,
) => {
  const { t } = useTranslation('journalAmend');
  const { showToast } = useToast();
  const mutation = useReverseJournalEntryMutation();
  const uploads = useAttachmentUploads();
  const form = useForm<TReverseEntryValues>({
    resolver: zodResolver(createReverseEntrySchema(entry.postingDate)),
    defaultValues: { postingDate: '', reversalBasis: '', documentNumber: '' },
  });
  const [postingDate, typedNumber] = useWatch({
    control: form.control,
    name: ['postingDate', 'documentNumber'],
  });
  const entryNumber = entry.entryNumber ?? '';
  const refusal = useReversalRefusal(mutation.error, {
    entryNumber,
    documentNumber: mutation.variables?.input.documentNumber ?? '',
  });

  const documentDate = readIsoDate(postingDate);
  const documentTypeId = entry.documentType?.id;
  const nextNumber = useNextDocumentNumberQuery(
    documentTypeId && documentDate ? { documentTypeId, documentDate } : null,
  );
  const needsNumber =
    nextNumber.data?.number === null || refusal.fieldTexts.documentNumber !== undefined;
  const lacksNumber = needsNumber && typedNumber.trim() === '';
  const lacksFiles = uploads.files.length === 0;

  const send = ({ reversalBasis, documentNumber }: TReverseEntryValues): void => {
    if (lacksNumber || lacksFiles || uploads.isUploading) return;
    const input = {
      version: entry.version,
      postingDate,
      reversalBasis,
      basisFileIds: uploads.files.map(({ storedFileId }) => storedFileId),
      ...(needsNumber ? { documentNumber } : {}),
    };
    mutation.mutate(
      { id: entry.id, input },
      {
        onSuccess: ({ entry: { entryNumber: reversalNumber } }) => {
          showToast(t('reverse.done', { entryNumber, reversalNumber: reversalNumber ?? '' }));
          onReversed();
        },
        onError: (error) => {
          if (hasErrorCode(error, EApiErrorCode.JournalEntryAmendBlocked))
            onBlocked(readJournalIssues(error));
        },
      },
    );
  };

  const { errors, isSubmitted } = form.formState;
  const dateKey = errors.postingDate?.message;
  const basisKey = errors.reversalBasis?.message;
  const dateValues = {
    field: t('reverse.postingDate'),
    date: formatIsoAsVnDate(entry.postingDate),
  };
  const basisMax = formatVnNumber(JOURNAL_REVERSAL_BASIS_MAX_LENGTH, 0);
  /** Under each box: what the dialog finds, all at once, else what the server said. */
  const ownTexts: TReversalFieldTexts = {
    postingDate: dateKey && t(dateKey, dateValues),
    documentNumber: isSubmitted && lacksNumber ? t('reverse.documentNumberRequired') : undefined,
    reversalBasis: basisKey && t(basisKey, { field: t('reverse.basis'), max: basisMax }),
    basisFileIds: isSubmitted && lacksFiles ? t('reverse.filesRequired') : undefined,
  };

  return {
    form,
    uploads,
    needsNumber,
    textOf: (field: keyof TReversalFieldTexts): string | undefined =>
      ownTexts[field] ?? refusal.fieldTexts[field],
    problem: refusal.problem,
    submit: (event: SyntheticEvent<HTMLFormElement>): void => {
      // What the server said of the last press no longer stands, whatever this one finds.
      mutation.reset();
      void form.handleSubmit(send)(event);
    },
    isPending: mutation.isPending,
    isBusy: mutation.isPending || uploads.isUploading,
  };
};
