import { EApiErrorCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';

import { formatMonth } from '../../format';
import { formatJournalErrorCode, useJournalIssueText } from '../../issue-text';

import type { IJournalEntryDetail } from '@finny/shared';
import type { TFunction } from 'i18next';

import type { IJournalIssueContext } from '../../issue-text';
import type { IEntryOutcome } from '../entry-form/entry-outcome';

/** The page shows each line as a row of its own, so a line is said by its own number. */
const toIssueContext = (entry: IJournalEntryDetail): IJournalIssueContext => ({
  documentNumber: entry.documentNumber ?? entry.expectedDocumentNumber ?? '',
  slots: [...entry.lines]
    .sort((a, b) => a.lineNo - b.lineNo)
    .map(({ lineNo, account }) => ({ row: lineNo - 1, account })),
});

/** What the code of a refused posting says, where that is not what it says of another write. */
const formatPostingErrorCode = (
  t: TFunction<'journal'>,
  code: EApiErrorCode | null,
  { period }: IJournalEntryDetail,
): string | null => {
  switch (code) {
    // UC 4.4 8d: a posting that never had the books to itself is one that stopped half-way (#50).
    case EApiErrorCode.LedgerBusy:
      return t('entryActions.outcome.failed');
    // UC 4.4 3a: a period locked since the draft was saved stops the posting before the others.
    case EApiErrorCode.PeriodLocked:
      return t('entryForm.issue.PERIOD_NOT_OPEN', { period: formatMonth(period.startDate) });
    default:
      return null;
  }
};

const getTitleKey = ({ postResult, isAnswerLost }: IEntryOutcome) => {
  if (postResult?.code === EApiErrorCode.JournalEntryNotDraft) {
    return 'entryActions.outcome.notDraftTitle';
  }
  return isAnswerLost ? 'entryActions.outcome.unknownTitle' : 'entryActions.outcome.refusedTitle';
};

/**
 * The words of a refused posting (design 4.4): a title, and one sentence for each thing wrong, all
 * at once, or the one of the error when the server sent no list. `failure` of the outcome is that
 * one, for a code that does not tell.
 */
export const useRefusedTexts = () => {
  const { t } = useTranslation('journal');
  const describe = useJournalIssueText();
  const companyName = useSessionQuery().data?.activeCompany?.name ?? '';

  return (entry: IJournalEntryDetail, outcome: IEntryOutcome) => {
    const code = outcome.postResult?.code ?? null;
    const context = toIssueContext(entry);
    const issues = outcome.postResult?.issues ?? [];
    const texts = issues.flatMap((issue) => describe(issue, context) ?? []);
    const sentence =
      formatPostingErrorCode(t, code, entry) ??
      formatJournalErrorCode(t, code, companyName) ??
      outcome.failure ??
      t('entryActions.outcome.failed');
    return { title: t(getTitleKey(outcome)), texts: texts.length > 0 ? texts : [sentence] };
  };
};
