import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { formatVnDateTime } from '@/lib';
import { cn, formatVnNumber } from '@mindra-ui';

import { getPartnerPath } from '../config';
import { formatPartnerMergeBasis } from '../format';
import styles from './partner-merge-history.module.css';
import { PartnerMergeSnapshotButton } from './partner-merge-snapshot-button';

import type { ICodedRef } from '@finny/shared';

import type { IPartnerField } from '../types';
import type {
  IPartnerMergeHistoryListProps,
  IPartnerMergeHistoryRowProps,
} from './partner-merge-history-table';

const PartnerMergeHistoryItem = ({ merge, onOpenSnapshot }: IPartnerMergeHistoryRowProps) => {
  const { t } = useTranslation('partner');

  const renderPartner = ({ id, code }: ICodedRef) => (
    <Link className={styles.link} to={getPartnerPath(id)}>
      {code}
    </Link>
  );
  const values: IPartnerField[] = [
    { label: t('mergeHistory.column.merged'), value: renderPartner(merge.merged) },
    { label: t('mergeHistory.column.kept'), value: renderPartner(merge.kept) },
    { label: t('mergeHistory.column.basis'), value: formatPartnerMergeBasis(merge, t) },
    { label: t('mergeHistory.column.confirmedBy'), value: merge.confirmedBy?.name },
    { label: t('mergeHistory.column.verificationNote'), value: merge.verificationNote },
    {
      label: t('mergeHistory.column.movedVouchers'),
      value: formatVnNumber(merge.movedVoucherCount, 0),
    },
  ];

  return (
    <li className={styles.item}>
      <div className={styles.itemHeader}>
        <p className={cn(styles.title, 'mindra-text-sm-medium')}>
          {formatVnDateTime(new Date(merge.mergedAt))}
        </p>
        <PartnerMergeSnapshotButton merge={merge} onOpenSnapshot={onOpenSnapshot} />
      </div>
      <dl className={cn(styles.values, 'mindra-text-xs-regular')}>
        {values.map(({ label, value }) => (
          <div key={label} className={styles.value}>
            <dt>{label}</dt>
            <dd>{value ?? t('companySetting.none')}</dd>
          </div>
        ))}
      </dl>
    </li>
  );
};

/** The merges on a tablet and a phone (not drawn): an item each, its values under one another. */
export const PartnerMergeHistoryItems = ({
  merges,
  onOpenSnapshot,
}: IPartnerMergeHistoryListProps) => (
  <ul className={styles.list}>
    {merges.map((merge) => (
      <PartnerMergeHistoryItem key={merge.id} merge={merge} onOpenSnapshot={onOpenSnapshot} />
    ))}
  </ul>
);
