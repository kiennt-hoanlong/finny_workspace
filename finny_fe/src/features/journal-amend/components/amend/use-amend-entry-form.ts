import { EApiErrorCode, JOURNAL_AMEND_REASON_MAX_LENGTH } from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { journalEntryPath, readJournalIssues } from '@/features/journal';
import { hasErrorCode } from '@/lib';
import { useToast } from '@mindra-ui';

import { amendReasonSchema } from '../../form-schemas';
import { useAmendJournalEntryMutation } from '../../hooks';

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
  exchangeRate,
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
  exchangeRate,
  templateId,
  inputMode,
  lines,
  attachments,
  cashFlowOverrides,
});

/** What is said above the cards: nothing changed (3b), or someone else changed the entry (4b). */
const getNoticeKey = (error: Error | null) => {
  if (hasErrorCode(error, EApiErrorCode.JournalEntryNoChange)) return 'amend.noChange';
  if (hasErrorCode(error, EApiErrorCode.JournalEntryStale)) return 'amend.stale';
  return null;
};

/**
 * "Lưu" of "Sửa bút toán" (UC 4.5 bước 3 to 6, QT-19): the entry keeps its numbers and stays posted.
 * Done, its page opens again with a toast, and with what the change did to its cash flow lines. A
 * period locked meanwhile is said in the lock box; nothing changed or a change by someone else, above
 * the cards; anything else, by the form (`saveError`).
 *
 * `entry` is the entry the form was filled from, not the one read again since: its version is what
 * keeps this save from undoing a change the user has not seen.
 */
export const useAmendEntryForm = (entry: IJournalEntryDetail) => {
  const { t } = useTranslation('journalAmend');
  const navigate = useNavigate();
  const { showToast } = useToast();
  const mutation = useAmendJournalEntryMutation();
  const reasonForm = useForm<TAmendReasonValues>({
    resolver: zodResolver(amendReasonSchema),
    defaultValues: { reason: '' },
  });
  const entryNumber = entry.entryNumber ?? '';

  const handleAmended = ({ entry: amended, notices }: IAmendedJournalEntry): void => {
    const key = amended.needsMisaReexport ? 'amend.doneReexport' : 'amend.done';
    showToast(t(key, { entryNumber }));
    const state: IEntryOutcomeState = { entryOutcome: { issues: [], notices, postResult: null } };
    void navigate(journalEntryPath(entry.id), { replace: true, state });
  };

  const save = (input: IJournalEntryInput): void => {
    void reasonForm.handleSubmit(({ reason }) => {
      const amendment = { version: entry.version, reason, entry: toAmendedEntry(input) };
      mutation.mutate({ id: entry.id, input: amendment }, { onSuccess: handleAmended });
    })();
  };

  const { error } = mutation;
  const isBlocked = hasErrorCode(error, EApiErrorCode.JournalEntryAmendBlocked);
  const noticeKey = getNoticeKey(error);
  const reasonMessage = reasonForm.formState.errors.reason?.message;
  return {
    reasonInput: reasonForm.register('reason'),
    reasonText: reasonMessage
      ? t(reasonMessage, { max: JOURNAL_AMEND_REASON_MAX_LENGTH })
      : undefined,
    /** "Lưu" says a missing reason with what the form finds, not after it. */
    checkReason: (): void => {
      void reasonForm.trigger();
    },
    save,
    isPending: mutation.isPending,
    isSent: !mutation.isIdle,
    saveError: isBlocked || noticeKey ? null : error,
    noticeText: noticeKey ? t(noticeKey) : null,
    blockers: isBlocked ? readJournalIssues(error) : null,
    closeBlocked: mutation.reset,
  };
};
