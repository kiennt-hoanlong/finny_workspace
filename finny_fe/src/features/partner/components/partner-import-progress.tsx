import { useTranslation } from 'react-i18next';

import { Skeleton } from '@mindra-ui';

import styles from './partner-import-progress.module.css';

import type { IPartnerImport } from '@finny/shared';

interface IPartnerImportProgressProps {
  run: IPartnerImport;
}

/**
 * An import still running (design 4.6, step 24): how many of its rows were read, each of them with
 * one result, and blocks where its counts and its rows will show.
 */
export const PartnerImportProgress = ({ run }: IPartnerImportProgressProps) => {
  const { t } = useTranslation('partner');
  const rowsRead = run.importedCount + run.errorCount + run.skippedCount + run.pendingCount;

  return (
    <div className={styles.progress}>
      <progress
        aria-label={t('import.result.progress')}
        className={styles.bar}
        max={run.totalRows}
        value={rowsRead}
      />
      <div className={styles.blocks}>
        <Skeleton className={styles.block} />
        <Skeleton className={styles.block} />
        <Skeleton className={styles.block} />
      </div>
    </div>
  );
};
