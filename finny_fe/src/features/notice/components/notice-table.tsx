import { ENoticeSort, ESortOrder } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import {
  DataGrid,
  GridBody,
  GridCheckboxHeaderCell,
  GridHead,
  GridHeaderCell,
  GridRow,
  GridSortHeaderCell,
} from '@mindra-ui';

import { useNoticeListParams } from '../hooks';
import { NoticeRow } from './notice-row';
import styles from './notice.module.css';

import type { INoticeListItem } from '@finny/shared';

import type { INoticeRowActions, INoticeSelection } from '../types';

/** The columns in the order of the design; each sorts the list at the server. */
const COLUMNS = [
  ENoticeSort.CreatedAt,
  ENoticeSort.Recipient,
  ENoticeSort.Company,
  ENoticeSort.Group,
  ENoticeSort.Status,
  ENoticeSort.Reason,
  ENoticeSort.SentAt,
  ENoticeSort.ReadAt,
] as const;

interface INoticeTableProps extends INoticeRowActions {
  notices: INoticeListItem[];
  selection: INoticeSelection;
  /** At least one row of the page can be marked. */
  hasSelectable: boolean;
  /** Without it the table has no column for the marks and none for "Gửi lại". */
  canResend: boolean;
}

/**
 * Columns of FIN-04 UC-02, "Danh sách thông báo". A header pressed sorts ascending, pressed again
 * descending; the column of the group and the title sorts by the group first.
 */
export const NoticeTable = ({
  notices,
  selection,
  hasSelectable,
  canResend,
  ...row
}: INoticeTableProps) => {
  const { t } = useTranslation('notice');
  const [{ sort, order }, setParams] = useNoticeListParams();

  const handleSort = (column: ENoticeSort): void => {
    const isAscending = sort === column && order === ESortOrder.Asc;
    void setParams({
      sort: column,
      order: isAscending ? ESortOrder.Desc : ESortOrder.Asc,
      page: null,
    });
  };

  return (
    <div className={styles.scroller}>
      <DataGrid className={styles.table}>
        <GridHead>
          <GridRow>
            {canResend && hasSelectable ? (
              <GridCheckboxHeaderCell
                checked={selection.allState === 'all'}
                indeterminate={selection.allState === 'some'}
                label={t('list.selectAll')}
                onChange={selection.toggleAll}
              />
            ) : null}
            {canResend && !hasSelectable ? <GridHeaderCell type="checkbox" /> : null}
            {COLUMNS.map((column) => (
              <GridSortHeaderCell
                key={column}
                onSort={() => handleSort(column)}
                sorted={sort === column ? (order ?? ESortOrder.Asc) : null}
              >
                {t(`column.${column}`)}
              </GridSortHeaderCell>
            ))}
            {canResend ? <GridHeaderCell aria-label={t('column.actions')} /> : null}
          </GridRow>
        </GridHead>
        <GridBody>
          {notices.map((notice) => (
            <NoticeRow
              key={notice.id}
              hasResendCells={canResend}
              notice={notice}
              selection={selection}
              {...row}
            />
          ))}
        </GridBody>
      </DataGrid>
    </div>
  );
};
