import { useRef, useState } from 'react';

import { EApiErrorCode, JOURNAL_AMEND_REASON_MAX_LENGTH } from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { journalEntryPath, readJournalIssues } from '@/features/journal';
import { hasErrorCode, useIsMounted, useUnsavedChanges } from '@/lib';
import { useToast } from '@mindra-ui';

import { amendReasonSchema } from '../../form-schemas';
import { useAmendJournalEntryMutation } from '../../hooks';
import { useCorrectionErrorText } from '../use-correction-error-text';

import type {
  IAmendedJournalEntry,
  IJournalEntryDetail,
  IJournalEntryInput,
  TAmendedJournalEntry,
} from '@finny/shared';

import type { IEntryOutcomeState } from '@/features/journal';

import type { TAmendReasonValues } from '../../form-schemas';

/** What an amendment sends of the form: the document type and number never change (QT-63 b). */
const toAmendedEntry = ({
  postingDate,
  documentDate,
  description,
  currencyCode,
  templateId,
  inputMode,
  lines,
  attachments,
  cashFlowOverrides,
}: IJournalEntryInput): TAmendedJournalEntry => ({
  postingDate,
  documentDate,
  description,
  currencyCode,
  templateId,
  inputMode,
  lines,
  attachments,
  cashFlowOverrides,
});

/**
 * "Lưu" of "Sửa bút toán" (UC 4.5 bước 3 to 6, QT-19): the entry keeps its numbers and stays posted.
 * Done, its page opens again with a toast, and with what the change did to its cash flow lines; a
 * form left while it was saving only says that it was done. A period locked meanwhile is said in the
 * lock box, which closes on the form as it was filled (FIN-01 mục 6 dòng 19 c); what is wrong with
 * the entry, by the form (`saveError`); any other refusal (3b, 4b, 5a), above the cards.
 *
 * `entry` is the entry the form was filled from, not the one read again since: its version is what
 * keeps this save from undoing a change the user has not seen.
 */
export const useAmendEntryForm = (entry: IJournalEntryDetail) => {
  const { t } = useTranslation('journalAmend');
  const navigate = useNavigate();
  const isMounted = useIsMounted();
  const { showToast } = useToast();
  const sayError = useCorrectionErrorText('amend');
  const [isSent, setIsSent] = useState(false);
  const reasonForm = useForm<TAmendReasonValues>({
    resolver: zodResolver(amendReasonSchema),
    defaultValues: { reason: '' },
  });
  const releaseReason = useUnsavedChanges(reasonForm.formState.isDirty);
  const releaseEntry = useRef<(() => void) | undefined>(undefined);
  const entryNumber = entry.entryNumber ?? '';

  const handleAmended = ({ entry: amended, notices }: IAmendedJournalEntry): void => {
    const key = amended.needsMisaReexport ? 'amend.doneReexport' : 'amend.done';
    showToast(t(key, { entryNumber }));
    releaseReason();
    releaseEntry.current?.();
    if (!isMounted()) return;
    const state: IEntryOutcomeState = { entryOutcome: { issues: [], notices, postResult: null } };
    void navigate(journalEntryPath(entry.id), { replace: true, state });
  };

  const mutation = useAmendJournalEntryMutation(handleAmended);

  const save = (input: IJournalEntryInput, release: () => void): void => {
    releaseEntry.current = release;
    void reasonForm.handleSubmit(({ reason }) => {
      setIsSent(true);
      const amendment = { version: entry.version, reason, entry: toAmendedEntry(input) };
      mutation.mutate({ id: entry.id, input: amendment });
    })();
  };

  const { error } = mutation;
  const isBlocked = hasErrorCode(error, EApiErrorCode.JournalEntryAmendBlocked);
  const issues = readJournalIssues(error);
  const getNoticeText = (): string | null => {
    if (isBlocked || issues.length > 0) return null;
    return hasErrorCode(error, EApiErrorCode.JournalEntryNoChange)
      ? t('amend.noChange')
      : sayError(error);
  };
  const reasonMessage = reasonForm.formState.errors.reason?.message;
  return {
    reasonInput: reasonForm.register('reason'),
    reasonText: reasonMessage
      ? t(reasonMessage, { max: JOURNAL_AMEND_REASON_MAX_LENGTH })
      : undefined,
    /** "Lưu" says a missing reason with what the form finds, not after it. */
    checkReason: async (): Promise<boolean> => {
      let isRight = false;
      // Not `trigger`: once submitted, the box is checked again as it is typed in.
      await reasonForm.handleSubmit(() => {
        isRight = true;
      })();
      return isRight;
    },
    save,
    isPending: mutation.isPending,
    /** "Lưu" was pressed here: the form stays, whatever became of the entry since. */
    isSent,
    saveError: isBlocked || issues.length === 0 ? null : error,
    noticeText: getNoticeText(),
    blockers: isBlocked ? issues : null,
    closeBlocked: mutation.reset,
  };
};
