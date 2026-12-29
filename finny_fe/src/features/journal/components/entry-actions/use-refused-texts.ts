import { EApiErrorCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';

import { formatMonth } from '../../format';
import { formatJournalErrorCode, useJournalIssueText } from '../../issue-text';

import type { IJournalEntryDetail, IJournalPostResult } from '@finny/shared';
import type { TFunction } from 'i18next';

import type { IJournalIssueContext } from '../../issue-text';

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

/**
 * The sentences of a refused posting (design 4.4): one for each thing wrong, all at once, or the
 * one of the error when the server sent no list. `failure`: that one, for a code that does not tell.
 */
export const useRefusedTexts = (
  entry: IJournalEntryDetail,
  { code, issues }: IJournalPostResult,
  failure: string | null,
): string[] => {
  const { t } = useTranslation('journal');
  const describe = useJournalIssueText();
  const companyName = useSessionQuery().data?.activeCompany?.name ?? '';
  const context = toIssueContext(entry);
  const texts = issues.flatMap((issue) => describe(issue, context) ?? []);
  if (texts.length > 0) return texts;
  const sentence =
    formatPostingErrorCode(t, code, entry) ??
    formatJournalErrorCode(t, code, companyName) ??
    failure ??
    t('entryActions.outcome.failed');
  return [sentence];
};
