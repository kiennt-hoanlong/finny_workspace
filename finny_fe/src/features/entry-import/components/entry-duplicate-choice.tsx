import { useId } from 'react';

import { useTranslation } from 'react-i18next';

import { cn, formatIsoAsVnDate, formatVnNumber } from '@mindra-ui';

import styles from './entry-duplicate-choice.module.css';

import type { IEntryImportDuplicate, IEntryImportDuplicateDraft } from '@finny/shared';
import type { TFunction } from 'i18next';

import type { TEntryCheck } from '../use-entry-check';

interface IEntryDuplicateChoiceProps extends Pick<TEntryCheck, 'merges' | 'chooseMerge'> {
  duplicate: IEntryImportDuplicate;
  isDisabled: boolean;
}

/** One draft is "đó"; several are told apart by their day and their total. */
const composeMergeText = (
  { documentDate, totalAmount }: IEntryImportDuplicateDraft,
  isOnlyDraft: boolean,
  t: TFunction<'entryImport'>,
): string => {
  if (isOnlyDraft) return t('duplicate.merge');
  const date = formatIsoAsVnDate(documentDate);
  return totalAmount === null
    ? t('duplicate.mergeOneMasked', { date })
    : t('duplicate.mergeOne', { date, total: formatVnNumber(totalAmount, 0) });
};

/**
 * 2k (design 4.17, "số chứng từ trùng bút toán Nháp"): the rows of a number that a draft has already
 * go into that draft, or make an entry of their own, which is what happens unless told otherwise.
 * Merged rows take the days of the draft, which is said where they are not those of the file.
 */
export const EntryDuplicateChoice = ({
  duplicate,
  merges,
  chooseMerge,
  isDisabled,
}: IEntryDuplicateChoiceProps) => {
  const { t } = useTranslation('entryImport');
  const name = useId();
  const { rowNo, documentNumber, documentDate, postingDate } = duplicate;
  const drafts = duplicate.drafts.filter(({ refusal }) => refusal === null);
  const mergedInto = merges.find((merge) => merge.rowNo === rowNo)?.journalEntryId ?? null;
  const hasOtherDays = (draft: IEntryImportDuplicateDraft): boolean =>
    draft.documentDate !== documentDate || draft.postingDate !== postingDate;

  return (
    <fieldset className={styles.choice} disabled={isDisabled}>
      <legend className={cn(styles.legend, 'mindra-text-sm-medium')}>
        {t('duplicate.document', { documentNumber, rowNo })}
      </legend>
      {drafts.map((draft) => (
        <label key={draft.id} className={cn(styles.option, 'mindra-text-sm-regular')}>
          <input
            checked={mergedInto === draft.id}
            className={styles.radio}
            name={name}
            onChange={() => chooseMerge(rowNo, draft.id)}
            type="radio"
          />
          <span>
            {composeMergeText(draft, drafts.length === 1, t)}
            {hasOtherDays(draft) ? (
              <span className={cn(styles.hint, 'mindra-text-xs-regular')}>
                {t('duplicate.otherDays')}
              </span>
            ) : null}
          </span>
        </label>
      ))}
      <label className={cn(styles.option, 'mindra-text-sm-regular')}>
        <input
          checked={mergedInto === null}
          className={styles.radio}
          name={name}
          onChange={() => chooseMerge(rowNo, null)}
          type="radio"
        />
        <span>{t('duplicate.separate')}</span>
      </label>
    </fieldset>
  );
};
