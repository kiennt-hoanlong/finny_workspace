import { useTranslation } from 'react-i18next';

import { Button } from '@mindra-ui';

import styles from './partner-merge-history.module.css';

import type { IPartnerMergeHistoryRowProps } from './partner-merge-history-table';

/** "Xem bản chụp" of a merge, link text set like the rest of its row. */
export const PartnerMergeSnapshotButton = ({
  merge,
  onOpenSnapshot,
}: IPartnerMergeHistoryRowProps) => {
  const { t } = useTranslation('partner');
  const codes = { merged: merge.merged.code, kept: merge.kept.code };

  return (
    <Button
      aria-label={t('mergeHistory.openSnapshotOf', codes)}
      className={styles.open}
      onClick={() => onOpenSnapshot(merge)}
      size="sm"
      variant="link"
    >
      {t('mergeHistory.openSnapshot')}
    </Button>
  );
};
