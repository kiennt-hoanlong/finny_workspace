import { useTranslation } from 'react-i18next';

import { BookPager } from '@/features/journal';
import { formatVnNumber, GridCell, GridRow } from '@mindra-ui';

import { usePagedList } from '../use-paged-list';
import { EntryAccountPicker } from './entry-account-picker';
import styles from './entry-check-accounts.module.css';

import type { IEntryImportAskRow } from '@finny/shared';

import type { IAccountLine } from '../account-lines';
import type { TEntryCheck } from '../use-entry-check';

/** "Tài khoản trong tệp" has this many columns. */
const COLUMN_COUNT = 5;

interface IEntryAccountRowsProps extends Pick<TEntryCheck, 'chooseAccount'> {
  line: IAccountLine;
  isDisabled: boolean;
}

/**
 * The rows of a line opened to choose for each (1426-q2), 50 a page: the row, its document and its
 * side, and the account it goes to. Given that of its line again, it follows the line.
 */
export const EntryAccountRows = ({ line, isDisabled, chooseAccount }: IEntryAccountRowsProps) => {
  const { t } = useTranslation('entryImport');
  const { items, meta, setPage } = usePagedList(line.rows);

  const describe = ({ documentNumber, side, amount }: IEntryImportAskRow): string => {
    const quoted = {
      documentNumber,
      side: t(`accounts.side.${side}`),
      amount: formatVnNumber(amount, 0),
    };
    return documentNumber === null
      ? t('accounts.rowDetailNoNumber', quoted)
      : t('accounts.rowDetail', quoted);
  };

  return (
    <>
      {items.map((row) => {
        const { rowNo, side } = row;
        return (
          <GridRow key={`${rowNo}:${side}`} className={styles.row}>
            <GridCell className={styles.indented}>{t('accounts.row', { rowNo })}</GridCell>
            <GridCell>{describe(row)}</GridCell>
            <GridCell />
            <GridCell>
              <EntryAccountPicker
                account={row.account ?? line.account}
                isDisabled={isDisabled}
                label={t('accounts.ofRow', { rowNo, side: t(`accounts.side.${side}`) })}
                onChoose={(chosen) =>
                  chooseAccount({ rowNo, side }, chosen.id === line.account?.id ? null : chosen)
                }
              />
            </GridCell>
            <GridCell />
          </GridRow>
        );
      })}
      {meta.totalPages > 1 ? (
        <GridRow className={styles.row}>
          <GridCell colSpan={COLUMN_COUNT}>
            <BookPager meta={meta} onPageChange={setPage} />
          </GridCell>
        </GridRow>
      ) : null}
    </>
  );
};
