import { countOf } from './format';

import type { IEntryImportPosting } from '@finny/shared';
import type { TFunction } from 'i18next';

import type { IEntryPostOutcome } from './types';

interface IPostedText {
  /** "Đã ghi sổ 2 bút toán nhập bù của Mindra". */
  title: string;
  /** "từ BT-2025-00001 đến BT-2025-00002, từ BT-2026-00001 đến BT-2026-00040": a part a year. */
  numbers: string;
}

/** 3a: "Lập bút toán Nháp" made nothing, as every document of the file was left out. */
export const composeAllSkippedText = (
  t: TFunction<'entryImport'>,
  documentCount: number,
): string => (documentCount === 1 ? t('skipped.allOne') : t('skipped.all', countOf(documentCount)));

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

/** What "Ghi sổ lần nhập" left behind (5a), and what to do about it. */
export const composeHeldText = (
  t: TFunction<'entryImport'>,
  { posting }: IEntryPostOutcome,
  { draftCount, company }: { draftCount: number; company: string },
): { title: string; hint: string } => {
  if (posting === null) {
    return { title: t('action.post.none'), hint: t('action.post.noneHint') };
  }
  const { title, numbers } = composePostedText(t, posting, company);
  return {
    title: t('action.post.doneWithNumbers', { done: title, numbers }),
    hint:
      draftCount === 1 ? t('action.post.leftOne') : t('action.post.leftMany', countOf(draftCount)),
  };
};
