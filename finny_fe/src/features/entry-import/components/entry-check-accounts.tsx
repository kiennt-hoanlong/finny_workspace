import { useId } from 'react';

import { useTranslation } from 'react-i18next';

import { BookPager } from '@/features/journal';
import { Checkbox, cn, DataGrid, GridBody, GridHead, GridHeaderCell, GridRow } from '@mindra-ui';

import { countOf } from '../format';
import { composeUnkeptSentences } from '../sentences';
import { usePagedList } from '../use-paged-list';
import { EntryAccountLine } from './entry-account-line';
import styles from './entry-check-accounts.module.css';
import { EntrySectionCard } from './entry-section-card';

import type { IEntryImportUnkeptChoice } from '@finny/shared';

import type { TEntryCheck } from '../use-entry-check';

interface IEntryCheckAccountsProps extends Pick<
  TEntryCheck,
  'accountLines' | 'chooseAccount' | 'isLookupSaved' | 'setIsLookupSaved'
> {
  unkept: readonly IEntryImportUnkeptChoice[];
  /** The drafts are being made of what is on screen. */
  isDisabled: boolean;
}

/**
 * "Tài khoản trong tệp" (design 4.17 bước 3, Figma 1665:236077): every account the file does not give
 * a usable Finny one for itself, those still to be chosen first, then those of the lookup table, which
 * may go to another in this import alone (1426-q1). "Lưu vào bảng tra" is of all of them; what it
 * cannot keep is said under it (2s).
 */
export const EntryCheckAccounts = ({
  accountLines,
  chooseAccount,
  isLookupSaved,
  setIsLookupSaved,
  unkept,
  isDisabled,
}: IEntryCheckAccountsProps) => {
  const { t } = useTranslation('entryImport');
  const saveId = useId();
  const { items, meta, setPage } = usePagedList(accountLines);
  if (accountLines.length === 0) return null;

  return (
    <>
      <EntrySectionCard
        note={t('accounts.count', countOf(accountLines.length))}
        title={t('accounts.title')}
      >
        <div className={styles.scroll}>
          <DataGrid className={styles.grid}>
            <GridHead>
              <GridRow>
                <GridHeaderCell className={styles.code}>{t('accounts.column.code')}</GridHeaderCell>
                <GridHeaderCell>{t('accounts.column.name')}</GridHeaderCell>
                <GridHeaderCell className={styles.rows} type="number">
                  {t('accounts.column.rows')}
                </GridHeaderCell>
                <GridHeaderCell className={styles.account}>
                  {t('accounts.column.account')}
                </GridHeaderCell>
                <GridHeaderCell className={styles.status}>
                  {t('accounts.column.status')}
                </GridHeaderCell>
              </GridRow>
            </GridHead>
            <GridBody>
              {items.map((line) => (
                <EntryAccountLine
                  key={line.key}
                  chooseAccount={chooseAccount}
                  isDisabled={isDisabled}
                  line={line}
                />
              ))}
            </GridBody>
          </DataGrid>
        </div>
      </EntrySectionCard>
      {meta.totalPages > 1 ? <BookPager meta={meta} onPageChange={setPage} /> : null}
      <div className={cn(styles.save, 'mindra-text-sm-regular')}>
        <label className={styles.saveLabel} htmlFor={saveId}>
          <Checkbox
            checked={isLookupSaved}
            disabled={isDisabled}
            id={saveId}
            onChange={(event) => setIsLookupSaved(event.target.checked)}
          />
          {t('accounts.save')}
        </label>
        {composeUnkeptSentences(unkept, t).map((sentence) => (
          <p key={sentence} className={styles.sentence}>
            {sentence}
          </p>
        ))}
      </div>
    </>
  );
};
