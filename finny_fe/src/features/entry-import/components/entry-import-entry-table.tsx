import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';

import { journalEntryPath } from '@/features/journal';
import { EntryStatusBadge } from '@/features/journal-book';
import {
  cn,
  DataGrid,
  formatIsoAsVnDate,
  formatVnNumber,
  GridBody,
  GridCell,
  GridFoot,
  GridHead,
  GridHeaderCell,
  GridRow,
} from '@mindra-ui';

import { countOf } from '../format';
import styles from './entry-import-entry-table.module.css';

import type { IEntryImportDetail, IEntryImportListEntry } from '@finny/shared';
import type { MouseEvent } from 'react';

/** The row would open the entry a second time. */
const keepFromRow = (event: MouseEvent): void => event.stopPropagation();

/**
 * One entry of an import. A draft has no number until it is posted. Who may not see what people are
 * paid gets no amount of an entry about it.
 */
const EntryImportEntryRow = ({ entry }: { entry: IEntryImportListEntry }) => {
  const { t } = useTranslation('entryImport');
  const navigate = useNavigate();
  const { entryNumber, documentNumber, description, totalAmount } = entry;
  const path = journalEntryPath(entry.id);
  const open = (): void => {
    void navigate(path);
  };

  return (
    <GridRow onClick={open}>
      <GridCell>
        <Link
          className={styles.open}
          onClick={keepFromRow}
          to={path}
          aria-label={
            entryNumber === null
              ? t('detail.entries.openUnnumbered', { name: documentNumber ?? description })
              : t('detail.entries.open', { name: entryNumber })
          }
        >
          {entryNumber ?? t('detail.entries.noNumber')}
        </Link>
      </GridCell>
      <GridCell className={styles.fromTablet}>{documentNumber}</GridCell>
      <GridCell className={styles.fromTablet}>{formatIsoAsVnDate(entry.postingDate)}</GridCell>
      <GridCell>{description}</GridCell>
      <GridCell type="number">
        {totalAmount === null ? null : formatVnNumber(totalAmount, 0)}
      </GridCell>
      <GridCell className={styles.fromTablet} type="status">
        <EntryStatusBadge status={entry.status} />
      </GridCell>
    </GridRow>
  );
};

/**
 * "Tổng" of design 4.17 bước 4: of the whole import, whatever the page shows of it. The debits and
 * the credits of posted entries are the same, and so are those of drafts.
 */
const EntryImportTotalRow = ({ detail }: { detail: IEntryImportDetail }) => {
  const { t } = useTranslation('entryImport');
  const total = detail.totalAmount === null ? null : formatVnNumber(detail.totalAmount, 0);

  return (
    <GridRow>
      <GridCell>{t('detail.entries.total')}</GridCell>
      <GridCell className={styles.fromTablet}>{t('entries', countOf(detail.entryCount))}</GridCell>
      <GridCell className={styles.fromTablet} />
      <GridCell>{total === null ? null : t('detail.entries.sides', { total })}</GridCell>
      <GridCell type="total">{total}</GridCell>
      <GridCell className={styles.fromTablet} />
    </GridRow>
  );
};

interface IEntryImportEntryTableProps {
  detail: IEntryImportDetail;
  /** Of the page on screen. */
  entries: IEntryImportListEntry[];
}

/**
 * The entries of an import: number, document, posting date, description, debit total, status, then
 * the totals of the import. The whole row opens the entry; the number is the link the keyboard and
 * screen readers go by. A phone keeps the number, the description and the total.
 */
export const EntryImportEntryTable = ({ detail, entries }: IEntryImportEntryTableProps) => {
  const { t } = useTranslation('entryImport');

  return (
    <DataGrid className={styles.grid}>
      <GridHead>
        <GridRow>
          <GridHeaderCell className={styles.number}>
            {t('detail.entries.column.entryNumber')}
          </GridHeaderCell>
          <GridHeaderCell className={cn(styles.document, styles.fromTablet)}>
            {t('detail.entries.column.documentNumber')}
          </GridHeaderCell>
          <GridHeaderCell className={cn(styles.date, styles.fromTablet)}>
            {t('detail.entries.column.date')}
          </GridHeaderCell>
          <GridHeaderCell>{t('detail.entries.column.description')}</GridHeaderCell>
          <GridHeaderCell className={styles.total} type="number">
            {t('detail.entries.column.total')}
          </GridHeaderCell>
          <GridHeaderCell className={cn(styles.status, styles.fromTablet)}>
            {t('detail.entries.column.status')}
          </GridHeaderCell>
        </GridRow>
      </GridHead>
      <GridBody>
        {entries.map((entry) => (
          <EntryImportEntryRow key={entry.id} entry={entry} />
        ))}
      </GridBody>
      <GridFoot>
        <EntryImportTotalRow detail={detail} />
      </GridFoot>
    </DataGrid>
  );
};
