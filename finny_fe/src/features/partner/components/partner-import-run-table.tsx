import { useTranslation } from 'react-i18next';

import { formatVnDateTime } from '@/lib';
import {
  Button,
  cn,
  DataGrid,
  GridBody,
  GridCell,
  GridHead,
  GridHeaderCell,
  GridRow,
} from '@mindra-ui';

import {
  formatPartnerImportCount,
  getPartnerImportName,
  hasPartnerImportErrorFile,
} from '../import-format';
import { PartnerImportStatusBadge } from './partner-import-badges';
import styles from './partner-import-run-table.module.css';

import type { IPartnerImport } from '@finny/shared';

export interface IPartnerImportRunActions {
  /** Shows the import under the list. */
  onSelect: (id: string) => void;
  onDownloadErrors: (run: IPartnerImport) => void;
  /** An error file is being built: one at a time. */
  isDownloadingErrors: boolean;
}

interface IPartnerImportRunTableProps extends IPartnerImportRunActions {
  runs: IPartnerImport[];
  selectedId: string;
  className?: string;
}

/** Count columns of design 4.6; a tablet keeps only "Chờ chọn". */
const COUNT_COLUMNS = [
  { key: 'total', field: 'totalRows', isWideOnly: true },
  { key: 'imported', field: 'importedCount', isWideOnly: true },
  { key: 'error', field: 'errorCount', isWideOnly: true },
  { key: 'skipped', field: 'skippedCount', isWideOnly: true },
  { key: 'pending', field: 'pendingCount', isWideOnly: false },
] as const satisfies readonly { key: string; field: keyof IPartnerImport; isWideOnly: boolean }[];

/**
 * "Tải tệp lỗi" of an upload that has finished with rows to correct. Design 4.6 also offers the
 * source file, which the API does not keep yet.
 */
const PartnerImportRunFiles = ({
  run,
  onDownloadErrors,
  isDownloadingErrors,
}: Pick<IPartnerImportRunActions, 'onDownloadErrors' | 'isDownloadingErrors'> & {
  run: IPartnerImport;
}) => {
  const { t } = useTranslation('partner');
  if (!hasPartnerImportErrorFile(run)) return <GridCell className={styles.wideOnly} />;

  return (
    <GridCell className={styles.wideOnly}>
      <Button
        aria-label={t('import.runs.downloadErrorsOf', { name: getPartnerImportName(run) })}
        className={styles.download}
        disabled={isDownloadingErrors}
        size="sm"
        variant="link"
        onClick={(event) => {
          // The row would also show this import and drop the filter of the one shown.
          event.stopPropagation();
          onDownloadErrors(run);
        }}
      >
        {t('import.runs.downloadErrors')}
      </Button>
    </GridCell>
  );
};

/** "Danh sách lượt nhập" of design 4.6 from a tablet up. Picking a row shows that import. */
export const PartnerImportRunTable = ({
  runs,
  selectedId,
  onSelect,
  onDownloadErrors,
  isDownloadingErrors,
  className,
}: IPartnerImportRunTableProps) => {
  const { t } = useTranslation('partner');

  return (
    <DataGrid className={cn(styles.grid, className)}>
      <GridHead>
        <GridRow>
          <GridHeaderCell className={styles.source}>
            {t('import.runs.column.source')}
          </GridHeaderCell>
          <GridHeaderCell>{t('import.runs.column.file')}</GridHeaderCell>
          <GridHeaderCell className={styles.uploader}>
            {t('import.runs.column.uploader')}
          </GridHeaderCell>
          <GridHeaderCell className={cn(styles.status, styles.wideOnly)}>
            {t('import.runs.column.status')}
          </GridHeaderCell>
          {COUNT_COLUMNS.map(({ key, isWideOnly }) => (
            <GridHeaderCell
              key={key}
              className={cn(styles[key], isWideOnly && styles.wideOnly)}
              type="number"
            >
              {t(`import.runs.column.${key}`)}
            </GridHeaderCell>
          ))}
          <GridHeaderCell className={cn(styles.files, styles.wideOnly)}>
            <span className={styles.hidden}>{t('import.runs.column.actions')}</span>
          </GridHeaderCell>
        </GridRow>
      </GridHead>
      <GridBody>
        {runs.map((run) => {
          const isSelected = run.id === selectedId;
          const label = t('import.runs.nameAndTime', {
            name: getPartnerImportName(run),
            time: formatVnDateTime(new Date(run.createdAt)),
          });
          return (
            <GridRow key={run.id} isSelected={isSelected} onClick={() => onSelect(run.id)}>
              <GridCell>{t(`import.source.${run.source}`)}</GridCell>
              <GridCell>
                <button
                  aria-current={isSelected || undefined}
                  className={styles.pick}
                  onClick={() => onSelect(run.id)}
                  type="button"
                >
                  {label}
                </button>
              </GridCell>
              <GridCell>{run.createdBy?.name ?? t('import.runs.system')}</GridCell>
              <GridCell className={styles.wideOnly} type="status">
                <PartnerImportStatusBadge status={run.status} />
              </GridCell>
              {COUNT_COLUMNS.map(({ key, field, isWideOnly }) => (
                <GridCell key={key} className={cn(isWideOnly && styles.wideOnly)} type="number">
                  {formatPartnerImportCount(run, field, t)}
                </GridCell>
              ))}
              <PartnerImportRunFiles
                isDownloadingErrors={isDownloadingErrors}
                onDownloadErrors={onDownloadErrors}
                run={run}
              />
            </GridRow>
          );
        })}
      </GridBody>
    </DataGrid>
  );
};
