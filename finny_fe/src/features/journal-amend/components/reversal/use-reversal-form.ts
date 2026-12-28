import { useState } from 'react';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import {
  journalEntryPath,
  useAttachmentUploads,
  useNextDocumentNumberQuery,
} from '@/features/journal';
import { getVnTodayIso } from '@/lib';
import { readIsoDate, useToast } from '@mindra-ui';

import { reverseEntrySchema } from '../../form-schemas';
import { useReverseJournalEntryMutation } from '../../hooks';
import { useReversalRefusal } from './use-reversal-refusal';

import type {
  IJournalAmendCheck,
  IJournalEntryDetail,
  ILedgerDayRange,
  IReversedJournalEntry,
} from '@finny/shared';
import type { SyntheticEvent } from 'react';

import type { IEntryOutcomeState } from '@/features/journal';

import type { TReverseEntryValues } from '../../form-schemas';

/** Today when the reversal may be dated today; else the open day nearest to it (QT-24.1). */
const getDefaultPostingDate = (range: ILedgerDayRange | null): string => {
  const today = getVnTodayIso();
  if (!range || today < range.from) return range?.from ?? today;
  return today > range.to ? range.to : today;
};

/**
 * "Đảo bút toán" (UC 4.5 luồng ghi đảo, QT-21): the posting date, the basis, its files and, when no
 * numbering rule is in force on that date, the document number (M-19). Posted, the original page
 * opens again with a toast; made but not posted, the page of the draft reversal says why.
 */
export const useReversalForm = (entry: IJournalEntryDetail, check: IJournalAmendCheck) => {
  const { t } = useTranslation('journalAmend');
  const navigate = useNavigate();
  const { showToast } = useToast();
  const mutation = useReverseJournalEntryMutation();
  const refusal = useReversalRefusal(mutation.error);
  const uploads = useAttachmentUploads();
  const [isTried, setTried] = useState(false);
  const form = useForm<TReverseEntryValues>({
    resolver: zodResolver(reverseEntrySchema),
    defaultValues: {
      postingDate: getDefaultPostingDate(check.reversalPostingDateRange),
      reversalBasis: '',
      documentNumber: '',
    },
  });
  const postingDate = useWatch({ control: form.control, name: 'postingDate' });
  const postingDay = readIsoDate(postingDate);
  const documentTypeId = entry.documentType?.id ?? null;
  const nextNumber = useNextDocumentNumberQuery(
    documentTypeId && postingDay ? { documentTypeId, documentDate: postingDay } : null,
  );
  const needsNumber = nextNumber.data?.number === null;
  const lacksFiles = isTried && uploads.files.length === 0;

  const handleReversed = ({ entry: reversal, postResult }: IReversedJournalEntry): void => {
    if (postResult.posted) {
      showToast(
        t('reverse.done', {
          entryNumber: entry.entryNumber ?? '',
          reversalNumber: reversal.entryNumber ?? '',
        }),
      );
      void navigate(journalEntryPath(entry.id), { replace: true });
      return;
    }
    showToast(t('reverse.notPosted'), 'destructive');
    const state: IEntryOutcomeState = { entryOutcome: { issues: [], notices: [], postResult } };
    void navigate(journalEntryPath(reversal.id), { replace: true, state });
  };

  const send = ({ reversalBasis, documentNumber }: TReverseEntryValues): void => {
    if (needsNumber && !documentNumber) {
      form.setError('documentNumber', { message: 'journalAmend:reverse.documentNumberRequired' });
      return;
    }
    if (uploads.files.length === 0 || uploads.isUploading) return;
    const input = {
      version: entry.version,
      postingDate,
      reversalBasis,
      basisFileIds: uploads.files.map(({ storedFileId }) => storedFileId),
      ...(needsNumber ? { documentNumber } : {}),
    };
    mutation.mutate({ id: entry.id, input }, { onSuccess: handleReversed });
  };

  return {
    form,
    uploads,
    needsNumber,
    lacksFiles,
    refusal,
    submit: (event: SyntheticEvent<HTMLFormElement>): void => {
      setTried(true);
      void form.handleSubmit(send)(event);
    },
    isPending: mutation.isPending,
    /** Sent: the page no longer checks whether the entry may be reversed, it says what came of it. */
    isSent: !mutation.isIdle,
  };
};
