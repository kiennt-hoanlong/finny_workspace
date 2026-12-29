import { useState } from 'react';

import { ADMIN_LIST_PAGE_SIZE } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { MisaLabelsCell } from '@/features/journal-book';
import {
  Button,
  Checkbox,
  cn,
  DataGrid,
  formatIsoAsVnDate,
  formatVnNumber,
  GridBody,
  GridCell,
  GridHead,
  GridHeaderCell,
  GridRow,
} from '@mindra-ui';

import styles from './misa-closing.module.css';

import type { IMisaOpenEntry } from '@finny/shared';

/** Of the first row "Xem thêm" adds: its box takes the focus, since the button may be gone. */
const focusBoxOf = (row: HTMLTableRowElement | null): void => {
  row?.querySelector('input')?.focus();
};

interface IMisaClosingListProps {
  /** "01/2027". */
  period: string;
  /** Every entry of the period still open, in the order of the books. */
  entries: readonly IMisaOpenEntry[];
  isLeftOpen: (entry: IMisaOpenEntry) => boolean;
  /** They are being closed as marked now. */
  isLocked: boolean;
  onToggle: (entry: IMisaOpenEntry) => void;
}

/**
 * The entries "Chốt version MISA" closes, each with its box "Để lại" (UC 4.19 bước 2 and 3; Figma
 * 1680:304637). A long list shows some rows at a time; what is not shown is closed all the same,
 * as the line under the table lets the user know.
 */
export const MisaClosingList = ({
  period,
  entries,
  isLeftOpen,
  isLocked,
  onToggle,
}: IMisaClosingListProps) => {
  const { t } = useTranslation('misaVersion');
  const [shownCount, setShownCount] = useState(ADMIN_LIST_PAGE_SIZE);
  const shown = entries.slice(0, shownCount);
  const firstAdded = shownCount - ADMIN_LIST_PAGE_SIZE;

  return (
    <>
      <div className={styles.list}>
        <DataGrid className={styles.grid}>
          <GridHead>
            <GridRow>
              <GridHeaderCell>{t('closing.column.leaveOpen')}</GridHeaderCell>
              <GridHeaderCell>{t('closing.column.entryNumber')}</GridHeaderCell>
              <GridHeaderCell>{t('closing.column.postingDate')}</GridHeaderCell>
              <GridHeaderCell>{t('closing.column.description')}</GridHeaderCell>
              <GridHeaderCell type="number">{t('closing.column.totalAmount')}</GridHeaderCell>
              <GridHeaderCell>{t('closing.column.label')}</GridHeaderCell>
            </GridRow>
          </GridHead>
          <GridBody>
            {shown.map((entry, index) => (
              <GridRow
                key={entry.id}
                ref={index > 0 && index === firstAdded ? focusBoxOf : undefined}
              >
                <GridCell type="checkbox">
                  <Checkbox
                    aria-label={t('closing.leaveOpen', { entryNumber: entry.entryNumber })}
                    checked={isLeftOpen(entry)}
                    disabled={isLocked}
                    onChange={() => onToggle(entry)}
                  />
                </GridCell>
                <GridCell>{entry.entryNumber}</GridCell>
                <GridCell>{formatIsoAsVnDate(entry.postingDate)}</GridCell>
                <GridCell className={styles.description}>{entry.description}</GridCell>
                <GridCell type="number">{formatVnNumber(entry.totalAmount, 0)}</GridCell>
                <MisaLabelsCell labels={entry.standing.labels} />
              </GridRow>
            ))}
          </GridBody>
        </DataGrid>
      </div>
      <div className={styles.shown}>
        <p className={cn(styles.note, 'mindra-text-sm-regular')}>
          {t('closing.shown', {
            shown: formatVnNumber(shown.length, 0),
            total: formatVnNumber(entries.length, 0),
            period,
          })}
        </p>
        {shown.length < entries.length ? (
          <Button
            onClick={() => setShownCount(shownCount + ADMIN_LIST_PAGE_SIZE)}
            size="sm"
            variant="outline"
          >
            {t('closing.more')}
          </Button>
        ) : null}
      </div>
    </>
  );
};
