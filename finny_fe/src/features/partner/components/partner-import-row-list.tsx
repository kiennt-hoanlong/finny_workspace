import { useTranslation } from 'react-i18next';

import { Button, cn } from '@mindra-ui';

import { PartnerImportRowCards } from './partner-import-row-cards';
import styles from './partner-import-row-list.module.css';
import { PartnerImportRowTable } from './partner-import-row-table';
import { PartnerSectionCard } from './partner-section-card';

import type { IPartnerImportRow } from '@finny/shared';

interface IPartnerImportRowListProps {
  rows: IPartnerImportRow[];
  /** Offered when the import has rows to put in the error file. */
  onDownloadErrors?: () => void;
  isDownloadingErrors?: boolean;
  /** The rows of the page left, kept while the page asked for is read. */
  isStale?: boolean;
}

/**
 * "Dòng lỗi, bỏ qua, chờ chọn" of design 4.6: the rows the import did not write, with the
 * reason, and the error file to correct them in Excel.
 */
export const PartnerImportRowList = ({
  rows,
  onDownloadErrors,
  isDownloadingErrors = false,
  isStale = false,
}: IPartnerImportRowListProps) => {
  const { t } = useTranslation('partner');
  const downloadButton = onDownloadErrors ? (
    <Button disabled={isDownloadingErrors} onClick={onDownloadErrors} size="sm" variant="outline">
      {t('import.runs.downloadErrors')}
    </Button>
  ) : null;

  return (
    <PartnerSectionCard
      isFlush
      actions={downloadButton}
      isStale={isStale}
      note={t('import.rows.note')}
      title={t('import.rows.title')}
    >
      {rows.length > 0 ? (
        <>
          <PartnerImportRowTable className={styles.table} rows={rows} />
          <PartnerImportRowCards className={styles.cards} rows={rows} />
        </>
      ) : (
        <p className={cn(styles.empty, 'mindra-text-sm-regular')}>{t('import.rows.empty')}</p>
      )}
    </PartnerSectionCard>
  );
};
