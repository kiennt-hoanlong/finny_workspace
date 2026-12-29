import { useTranslation } from 'react-i18next';

import { useJournalIssueText } from '@/features/journal';

import { formatCorrectionBlocker } from './correction-blocker-text';

import type { IJournalIssue } from '@finny/shared';

import type { TCorrection } from './correction-blocker-text';

interface ICorrectionContext {
  correction: TCorrection;
  /** Of the entry to correct. */
  entryNumber: string;
  /** The one that was sent, for the sentences that quote it (M-19). */
  documentNumber?: string;
}

/**
 * What the server found wrong with a correction, in one sentence: about the entry, or about a box of
 * "Ghi đảo", the one dialog that has boxes the server names.
 */
export const useCorrectionIssueText = ({
  correction,
  entryNumber,
  documentNumber = '',
}: ICorrectionContext) => {
  const { t } = useTranslation('journalAmend');
  const describe = useJournalIssueText();
  return (issue: IJournalIssue): string => {
    const text =
      formatCorrectionBlocker(t, issue, { correction, entryNumber }) ??
      describe(issue, { documentNumber });
    if (text !== null) return text;
    return issue.field === undefined
      ? t('blocker.unknown', { verb: t(`verb.${correction}`) })
      : t('reverse.fieldRefused');
  };
};
