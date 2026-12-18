import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';

import { formatJournalErrorCode, useJournalIssueText } from '../../issue-text';

import type { IJournalEntryDetail, IJournalPostResult } from '@finny/shared';

import type { IJournalIssueContext } from '../../issue-text';

/** The page shows each line as a row of its own, so a line is said by its own number. */
const toIssueContext = (entry: IJournalEntryDetail): IJournalIssueContext => ({
  documentDate: entry.documentDate,
  documentNumber: entry.documentNumber ?? entry.expectedDocumentNumber ?? '',
  slots: [...entry.lines]
    .sort((a, b) => a.lineNo - b.lineNo)
    .map(({ lineNo, account, dueDate }) => ({ row: lineNo - 1, account, dueDate })),
});

/**
 * The sentences of a refused posting (design 4.4): one for each thing wrong, all at once, or the
 * one of the error when the server sent no list.
 */
export const useRefusedTexts = (
  entry: IJournalEntryDetail,
  { code, issues }: IJournalPostResult,
): string[] => {
  const { t } = useTranslation('journal');
  const describe = useJournalIssueText();
  const companyName = useSessionQuery().data?.activeCompany?.name ?? '';
  const context = toIssueContext(entry);
  const texts = issues.flatMap((issue) => describe(issue, context) ?? []);
  if (texts.length > 0) return texts;
  return [formatJournalErrorCode(t, code, companyName) ?? t('entryActions.outcome.failed')];
};
