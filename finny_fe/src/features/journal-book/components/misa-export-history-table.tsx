import { useTranslation } from 'react-i18next';

import { formatMonth } from '@/features/journal';
import { formatVnDate, formatVnDateTime, getErrorTextWithCode, useFocusAfterSend } from '@/lib';
import {
  Button,
  cn,
  DataGrid,
  formatVnNumber,
  GridBody,
  GridCell,
  GridHead,
  GridHeaderCell,
  GridRow,
  useToast,
} from '@mindra-ui';

import { useDownloadMisaExportMutation } from '../hooks';
import bookStyles from './book-table.module.css';
import styles from './misa-export-history.module.css';

import type { IAccountingOverviewPeriod, IMisaExport } from '@finny/shared';

interface IMisaExportHistoryTableProps {
  /** Newest first. */
  exports: readonly IMisaExport[];
  /** Every period of the company, to name the one of each export. */
  periods: readonly IAccountingOverviewPeriod[];
  /** Whoever may export gets the files again; the others only read the list (QT-89). */
  canDownload: boolean;
}

/** The rows of "Các lần đã xuất sang MISA" (Figma 1665:224098). */
export const MisaExportHistoryTable = ({
  exports,
  periods,
  canDownload,
}: IMisaExportHistoryTableProps) => {
  const { t } = useTranslation('journalBook');
  const { t: tCommon } = useTranslation('common');
  const { showToast } = useToast();
  const { mutate: download, isPending, error } = useDownloadMisaExportMutation();
  useFocusAfterSend(isPending);
  const failure = error ? getErrorTextWithCode(error) : null;
  const monthOf = (periodId: string): string => {
    const period = periods.find(({ id }) => id === periodId);
    return period ? formatMonth(period.startDate) : '';
  };
  const handleDownload = ({
    id,
    fileName,
    exportedAt,
  }: Pick<IMisaExport, 'id' | 'fileName' | 'exportedAt'>): void => {
    const sayDone = (): void => {
      const date = formatVnDate(new Date(exportedAt));
      showToast(t('misaExports.downloaded', { date }));
    };
    download({ id, fileName }, { onSuccess: sayDone });
  };

  return (
    <>
      <div className={bookStyles.scroll}>
        <DataGrid className={bookStyles.grid}>
          <GridHead>
            <GridRow>
              <GridHeaderCell className={styles.exportNo}>
                {t('misaExports.column.exportNo')}
              </GridHeaderCell>
              <GridHeaderCell className={styles.period}>
                {t('misaExports.column.period')}
              </GridHeaderCell>
              <GridHeaderCell className={styles.exportedBy}>
                {t('misaExports.column.exportedBy')}
              </GridHeaderCell>
              <GridHeaderCell className={styles.exportedAt}>
                {t('misaExports.column.exportedAt')}
              </GridHeaderCell>
              <GridHeaderCell className={styles.count} type="number">
                {t('misaExports.column.entryCount')}
              </GridHeaderCell>
              <GridHeaderCell className={styles.count} type="number">
                {t('misaExports.column.lineCount')}
              </GridHeaderCell>
              <GridHeaderCell>{t('misaExports.column.file')}</GridHeaderCell>
            </GridRow>
          </GridHead>
          <GridBody>
            {exports.map(
              ({
                id,
                exportNo,
                periodId,
                exportedBy,
                exportedAt,
                entryCount,
                lineCount,
                fileName,
              }) => (
                <GridRow key={id}>
                  <GridCell>{formatVnNumber(exportNo, 0)}</GridCell>
                  <GridCell>{monthOf(periodId)}</GridCell>
                  <GridCell>{exportedBy.name}</GridCell>
                  <GridCell>{formatVnDateTime(new Date(exportedAt))}</GridCell>
                  <GridCell type="number">{formatVnNumber(entryCount, 0)}</GridCell>
                  <GridCell type="number">{formatVnNumber(lineCount, 0)}</GridCell>
                  <GridCell>
                    {canDownload ? (
                      <Button
                        aria-label={t('misaExports.download', { file: fileName })}
                        className={styles.file}
                        disabled={isPending}
                        onClick={() => handleDownload({ id, fileName, exportedAt })}
                        size="sm"
                        variant="link"
                      >
                        {fileName}
                      </Button>
                    ) : (
                      fileName
                    )}
                  </GridCell>
                </GridRow>
              ),
            )}
          </GridBody>
        </DataGrid>
      </div>
      {failure ? (
        <p className={cn(styles.error, 'mindra-text-sm-regular')} role="alert">
          {tCommon(failure.key, { code: failure.code })}
        </p>
      ) : null}
    </>
  );
};
