import { EJournalIssueCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { toInSentence } from '@/lib';

import { formatMonth } from './format';
import { useJournalIssueText } from './issue-text';

import type { IJournalEntryImportIssue, IJournalIssue } from '@finny/shared';

/**
 * What keeps a draft made of a catch-up file from being posted (UC 4.17, 5a), in the words of "Ghi sổ
 * bút toán", to go after the row of the file. The lines of an entry are not the rows of the file: the
 * number of one is left out. `null` for what has no sentence of its own.
 */
export const useImportIssueText = () => {
  const { t } = useTranslation('entryImport');
  const { t: tJournal } = useTranslation('journal');
  const describe = useJournalIssueText();

  return (issue: IJournalIssue, documentNumber?: string | null): string | null => {
    const { code, lineNo, params } = issue;
    // It was locked since the drafts were made: reopened, the entry keeps the day of the file.
    if (code === EJournalIssueCode.PeriodNotOpen && typeof params?.period === 'string') {
      return t('detail.issues.periodLocked', { period: formatMonth(`${params.period}-01`) });
    }
    // Its sentence starts with the number of the line in the entry, beside that of the file.
    if (code === EJournalIssueCode.LineAmountInvalid) return t('detail.issues.lineAmount');
    const text = describe(issue, documentNumber ? { documentNumber } : {});
    const ofLine = tJournal('entryForm.error.ofLine', { lineNo, sentence: '' });
    return text?.startsWith(ofLine) ? text.slice(ofLine.length) : text;
  };
};

/** The same on the draft itself: "Dòng 5 của tệp: tài khoản 331 bắt buộc có đối tượng…". */
export const useDraftIssueText = () => {
  const { t } = useTranslation('entryImport');
  const describe = useImportIssueText();

  return ({ rowNo, fileName, issue }: IJournalEntryImportIssue): string => {
    const sentence = toInSentence(describe(issue) ?? t('entryMarks.unknown'));
    return fileName === null
      ? t('row.sentence', { rowNo, sentence })
      : t('row.sentenceOfFile', { rowNo, fileName, sentence });
  };
};
