import { EJournalIssueCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { formatMonth, useJournalIssueText } from '@/features/journal';
import { toInSentence } from '@/lib';

import type { IEntryImportIssue } from '@finny/shared';

/** A row of "Lỗi khi ghi sổ" (UC 4.17, 5a). */
interface IIssueRow {
  key: string;
  /** The draft to complete, and what it goes by: "Nháp · PC00008". */
  entryId: string;
  name: string;
  /** The row at fault, in the file of the import or in the one the sentence names. */
  rowNo: number;
  text: string;
}

/**
 * What keeps each draft from being posted, in the words of "Ghi sổ bút toán", which start with the
 * number of its document and the row of the file: "Chứng từ PC00008 (dòng 5 của tệp): tài khoản 6427
 * bắt buộc có phòng ban. Hãy chọn phòng ban". The lines of an entry are not the rows of the file: the
 * number of one is left out, and what is said twice of a row is said once.
 */
export const useIssueRows = (issues: readonly IEntryImportIssue[]): IIssueRow[] => {
  const { t } = useTranslation('entryImport');
  const { t: tJournal } = useTranslation('journal');
  const describe = useJournalIssueText();

  const describeAlone = ({ issue, documentNumber }: IEntryImportIssue): string => {
    const { code, lineNo, params } = issue;
    // It was locked since the drafts were made: reopened, the entry keeps the day of the file.
    if (code === EJournalIssueCode.PeriodNotOpen && typeof params?.period === 'string') {
      return t('detail.issues.periodLocked', { period: formatMonth(`${params.period}-01`) });
    }
    // Its sentence starts with the number of the line in the entry, beside that of the file.
    if (code === EJournalIssueCode.LineAmountInvalid) return t('detail.issues.lineAmount');
    const context = documentNumber === null ? {} : { documentNumber };
    const text = describe(issue, context) ?? t('detail.issues.unknown');
    const ofLine = tJournal('entryForm.error.ofLine', { lineNo, sentence: '' });
    return text.startsWith(ofLine) ? text.slice(ofLine.length) : text;
  };

  const describeRow = (row: IEntryImportIssue): string => {
    const { documentNumber, rowNo, fileName } = row;
    const sentence = toInSentence(describeAlone(row));
    const place = { documentNumber, rowNo, fileName, sentence };
    if (documentNumber === null) {
      return fileName === null ? t('row.sentence', place) : t('row.sentenceOfFile', place);
    }
    return fileName === null
      ? t('detail.issues.ofDocument', place)
      : t('detail.issues.ofDocumentOfFile', place);
  };

  const rows = issues.map((row): IIssueRow => {
    const { entryId, documentNumber, rowNo } = row;
    const text = describeRow(row);
    const number = documentNumber ?? t('detail.entries.noNumber');
    const name = t('detail.issues.draft', { number });
    return { key: `${entryId} ${text}`, entryId, name, rowNo, text };
  });
  return [...new Map(rows.map((row) => [row.key, row])).values()];
};
