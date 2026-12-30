import { useState } from 'react';

import { JOURNAL_FILES_PER_REQUEST_MAX, JOURNAL_REVERSAL_BASIS_MAX_LENGTH } from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { useAttachmentUploads, useNextDocumentNumberQuery } from '@/features/journal';
import { getFieldErrors } from '@/lib';
import { formatIsoAsVnDate, formatVnNumber, readIsoDate, useToast } from '@mindra-ui';

import { createReverseEntrySchema } from '../../form-schemas';
import { useReverseJournalEntryMutation } from '../../hooks';
import { useReversalRefusal } from './use-reversal-refusal';

import type { IJournalEntryDetail } from '@finny/shared';
import type { SyntheticEvent } from 'react';

import type { TReverseEntryValues } from '../../form-schemas';
import type { TReversalField, TReversalFieldTexts } from './use-reversal-refusal';

/**
 * "Ghi đảo" (UC 4.5 luồng ghi đảo, QT-21): the posting date, the basis, its files and, when no
 * numbering rule is in force on that date, the document number (M-19). Done, a toast names both
 * entries and the page of the original, read again, shows it reversed. Refused, the dialog says why
 * and keeps what was typed.
 */
export const useReverseEntryForm = (entry: IJournalEntryDetail, onReversed: () => void) => {
  const { t } = useTranslation('journalAmend');
  const { showToast } = useToast();
  const mutation = useReverseJournalEntryMutation();
  const uploads = useAttachmentUploads({
    limit: {
      count: JOURNAL_FILES_PER_REQUEST_MAX,
      message: t('reverse.fileLimit', { count: JOURNAL_FILES_PER_REQUEST_MAX }),
    },
  });
  /** The day the server asked a number for, when it alone knew that no rule is in force. */
  const [unnumberedDay, setUnnumberedDay] = useState<string | null>(null);
  const form = useForm<TReverseEntryValues>({
    resolver: zodResolver(createReverseEntrySchema(entry.postingDate)),
    defaultValues: { postingDate: '', reversalBasis: '', documentNumber: '' },
  });
  const [postingDate, typedNumber, typedBasis] = useWatch({
    control: form.control,
    name: ['postingDate', 'documentNumber', 'reversalBasis'],
  });
  const entryNumber = entry.entryNumber ?? '';
  const { error, variables } = mutation;
  const refusal = useReversalRefusal({ error, sent: variables?.input }, entryNumber);

  const documentDate = readIsoDate(postingDate);
  const documentTypeId = entry.documentType?.id;
  const nextNumber = useNextDocumentNumberQuery(
    documentTypeId && documentDate ? { documentTypeId, documentDate } : null,
  );
  const needsNumber = nextNumber.data?.number === null || unnumberedDay === postingDate;
  const lacksNumber = needsNumber && typedNumber.trim() === '';
  const lacksFiles = uploads.files.length === 0;
  const input = {
    version: entry.version,
    postingDate,
    reversalBasis: typedBasis.trim(),
    basisFileIds: uploads.files.map(({ storedFileId }) => storedFileId),
    ...(needsNumber ? { documentNumber: typedNumber.trim() } : {}),
  };

  const send = (): void => {
    if (lacksNumber || lacksFiles || uploads.isUploading) return;
    mutation.mutate(
      { id: entry.id, input },
      {
        onSuccess: ({ entry: { entryNumber: reversalNumber } }) => {
          showToast(t('reverse.done', { entryNumber, reversalNumber: reversalNumber ?? '' }));
          onReversed();
        },
        onError: (refused) => {
          if (getFieldErrors(refused).some(({ field }) => field === 'documentNumber'))
            setUnnumberedDay(postingDate);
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
    basisFileIds:
      isSubmitted && lacksFiles && !uploads.isUploading
        ? t('journal:entryForm.attachments.basisRequired')
        : undefined,
  };

  return {
    form,
    uploads,
    needsNumber,
    textOf: (field: TReversalField): string | undefined =>
      ownTexts[field] ?? refusal.fieldTextOf(field, input),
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
