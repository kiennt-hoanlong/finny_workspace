import { EApiErrorCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';

import { useJournalIssueText } from '../../issue-text';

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

  switch (code) {
    case EApiErrorCode.ChiefAccountantMissing:
      return [t('entryActions.outcome.chiefAccountantMissing')];
    case EApiErrorCode.JournalEntryStale:
      return [t('errors.JOURNAL_ENTRY_STALE')];
    case EApiErrorCode.LedgerBusy:
      return [t('errors.LEDGER_BUSY')];
    case EApiErrorCode.CompanyInactive:
      return [t('errors.COMPANY_INACTIVE', { company: companyName })];
    default:
      return [t('entryActions.outcome.failed')];
  }
};
