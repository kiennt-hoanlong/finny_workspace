import { EJournalIssueCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useJournalIssueText } from '@/features/journal';

import { formatSalaryMonth } from './format';

import type { IJournalIssue } from '@finny/shared';

/** A row of "Lỗi khi ghi sổ" (UC 4.16, 5a). */
export interface IPostIssueRow {
  key: string;
  /** The draft to complete. */
  entryId: string | null;
  employeeCode: string;
  /** Its row of the file; `null` for an import made before v0.4.0, which did not keep it. */
  lineNo: number | null;
  text: string;
}

/** "Kỳ 07/2025 đã khóa" after the employee and the row: "NV012 (dòng 2 của tệp): kỳ 07/2025 …". */
const toInSentence = (text: string): string =>
  text.charAt(0).toLocaleLowerCase('vi') + text.slice(1);

/** "Tài khoản 6421 …" where nothing is known to put before it. */
const toOwnSentence = (text: string): string =>
  text.charAt(0).toLocaleUpperCase('vi') + text.slice(1);

/**
 * What keeps each draft from being posted, in the words of "Ghi sổ bút toán", which start with the
 * code of the employee and their row of the file: "NV012 (dòng 2 của tệp): tài khoản 6421 bắt buộc
 * có phòng ban. Hãy chọn phòng ban". The lines of an entry are not those of the file: the number of
 * one is left out, and what is said of several lines of a draft is said once.
 */
export const usePostIssueRows = (issues: IJournalIssue[]): IPostIssueRow[] => {
  const { t } = useTranslation('payrollImport');
  const { t: tJournal } = useTranslation('journal');
  const describe = useJournalIssueText();

  const describeAlone = (issue: IJournalIssue): string => {
    const period = issue.params?.period;
    // Its posting date is the end of the salary month and cannot be changed: the period is reopened.
    if (issue.code === EJournalIssueCode.PeriodNotOpen && typeof period === 'string') {
      return t('action.post.periodLocked', { period: formatSalaryMonth(period) });
    }
    // Its sentence starts with the number of the line in the entry, beside that of the file.
    if (issue.code === EJournalIssueCode.LineAmountInvalid) return t('detail.issues.lineAmount');
    const text = describe(issue) ?? t('detail.issues.unknown');
    const ofLine = tJournal('entryForm.error.ofLine', { lineNo: issue.lineNo, sentence: '' });
    return text.startsWith(ofLine) ? text.slice(ofLine.length) : text;
  };

  const describeRow = (issue: IJournalIssue, code: string, line: number | null): string => {
    const text = describeAlone(issue);
    const sentence = toInSentence(text);
    if (code && line !== null) return t('detail.issues.ofEmployee', { code, line, sentence });
    if (code) return t('detail.issues.ofCode', { code, sentence });
    return line === null ? toOwnSentence(text) : t('detail.issues.ofLine', { line, sentence });
  };

  const rows = new Map<string, IPostIssueRow>();
  issues.forEach((issue) => {
    const { entryId = null, params = {} } = issue;
    const employeeCode = typeof params.employeeCode === 'string' ? params.employeeCode : '';
    const lineNo = typeof params.fileLineNo === 'number' ? params.fileLineNo : null;
    const text = describeRow(issue, employeeCode, lineNo);
    const key = `${entryId ?? ''} ${text}`;
    if (!rows.has(key)) rows.set(key, { key, entryId, employeeCode, lineNo, text });
  });
  return [...rows.values()];
};
