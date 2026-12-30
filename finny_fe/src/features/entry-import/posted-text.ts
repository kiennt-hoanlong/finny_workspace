import { countOf } from './format';

import type { IEntryImportPosting } from '@finny/shared';
import type { TFunction } from 'i18next';

interface IPostedText {
  /** "Đã ghi sổ 2 bút toán nhập bù của Mindra". */
  title: string;
  /** "từ BT-2025-00001 đến BT-2025-00002, từ BT-2026-00001 đến BT-2026-00040": a part a year. */
  numbers: string;
}

/** What "Ghi sổ lần nhập" posted, and the numbers it gave (UC 4.17 bước 7). */
export const composePostedText = (
  t: TFunction<'entryImport'>,
  { postedCount, entryNumbers }: IEntryImportPosting,
  company: string,
): IPostedText => ({
  title: t('action.post.done', { ...countOf(postedCount), company }),
  numbers: entryNumbers
    .map(({ first, last }) =>
      first === last
        ? t('action.post.number', { number: first })
        : t('action.post.numbers', { first, last }),
    )
    .join(', '),
});
