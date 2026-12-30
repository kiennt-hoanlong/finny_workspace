import { formatVnNumber } from '@mindra-ui';

import { formatSalaryMonth } from './format';

import type { IPostedPayrollImport } from '@finny/shared';
import type { TFunction } from 'i18next';

interface IPostedText {
  /** "Đã ghi sổ 3 bút toán lương tháng 07/2025 của Mindra". */
  title: string;
  /** "từ BT-2025-00001 đến BT-2025-00003, số chứng từ từ PKT-2025-00001 đến PKT-2025-00003". */
  numbers: string;
}

/** What "Ghi sổ lần nhập" posted, and the numbers it gave (UC 4.16 bước 7). */
export const composePostedText = (
  t: TFunction<'payrollImport'>,
  { payrollImport, postedCount, entryNumbers, documentNumbers }: IPostedPayrollImport,
  company: string,
): IPostedText => {
  const entries =
    entryNumbers.first === entryNumbers.last
      ? t('action.post.entryNumber', { number: entryNumbers.first })
      : t('action.post.entryNumbers', { first: entryNumbers.first, last: entryNumbers.last });
  const title = t('action.post.done', {
    count: postedCount,
    total: formatVnNumber(postedCount, 0),
    month: formatSalaryMonth(payrollImport.salaryMonth),
    company,
  });
  // Every entry had its document number typed on it: Finny gave none.
  if (documentNumbers === null) return { title, numbers: entries };

  const { first, last } = documentNumbers;
  const documents =
    first === last
      ? t('action.post.documentNumber', { number: first })
      : t('action.post.documentNumbers', { first, last });
  return { title, numbers: t('action.post.numbers', { entries, documents }) };
};
