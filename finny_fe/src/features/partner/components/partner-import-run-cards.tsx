import { useTranslation } from 'react-i18next';

import { formatVnDateTime } from '@/lib';
import { cn, formatVnNumber } from '@mindra-ui';

import { getPartnerImportName } from '../import-format';
import { isPartnerImportRunning } from '../queries';
import { PartnerImportStatusBadge } from './partner-import-badges';
import styles from './partner-import-run-cards.module.css';

import type { IPartnerImport } from '@finny/shared';

interface IPartnerImportRunCardsProps {
  runs: IPartnerImport[];
  selectedId: string;
  onSelect: (id: string) => void;
  className?: string;
}

/** "Danh sách lượt nhập" on a phone (design 4.6, Mobile): one item per import. */
export const PartnerImportRunCards = ({
  runs,
  selectedId,
  onSelect,
  className,
}: IPartnerImportRunCardsProps) => {
  const { t } = useTranslation('partner');

  return (
    <ul className={cn(styles.list, className)}>
      {runs.map((run) => {
        const isSelected = run.id === selectedId;
        const title = [
          t(`import.source.${run.source}`),
          getPartnerImportName(run),
          formatVnDateTime(new Date(run.createdAt)),
        ].join(' · ');
        const uploader = run.createdBy?.name ?? t('import.runs.system');
        const rows = t('import.runs.rowCount', {
          count: run.totalRows,
          total: formatVnNumber(run.totalRows, 0),
        });
        const counts = {
          uploader,
          rows,
          imported: formatVnNumber(run.importedCount, 0),
          errors: t('import.runs.errorCount', {
            count: run.errorCount,
            total: formatVnNumber(run.errorCount, 0),
          }),
          skipped: formatVnNumber(run.skippedCount, 0),
          pending: formatVnNumber(run.pendingCount, 0),
        };
        // As the table: no result is counted while rows are still to be read.
        const summary = isPartnerImportRunning(run)
          ? [uploader, rows].join(' · ')
          : t('import.runs.summary', counts);
        return (
          <li key={run.id}>
            <button
              aria-current={isSelected || undefined}
              className={cn(styles.item, isSelected && styles.selected)}
              onClick={() => onSelect(run.id)}
              type="button"
            >
              <span className={styles.text}>
                <span className={cn(styles.title, 'mindra-text-sm-medium')}>{title}</span>
                <span className={cn(styles.summary, 'mindra-text-xs-regular')}>{summary}</span>
              </span>
              <PartnerImportStatusBadge status={run.status} />
            </button>
          </li>
        );
      })}
    </ul>
  );
};
