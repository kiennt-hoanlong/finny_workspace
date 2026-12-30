import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { formatVnDateTime } from '@/lib';
import {
  DataGrid,
  formatVnNumber,
  GridBody,
  GridCell,
  GridHead,
  GridHeaderCell,
  GridRow,
} from '@mindra-ui';

import { getPartnerPath } from '../config';
import { formatPartnerMergeBasis } from '../format';
import styles from './partner-merge-history.module.css';
import { PartnerMergeSnapshotButton } from './partner-merge-snapshot-button';

import type { ICodedRef, IPartnerMerge } from '@finny/shared';

export interface IPartnerMergeHistoryListProps {
  merges: IPartnerMerge[];
  onOpenSnapshot: (merge: IPartnerMerge) => void;
}

export interface IPartnerMergeHistoryRowProps extends Pick<
  IPartnerMergeHistoryListProps,
  'onOpenSnapshot'
> {
  merge: IPartnerMerge;
}

const PartnerMergeHistoryRow = ({ merge, onOpenSnapshot }: IPartnerMergeHistoryRowProps) => {
  const { t } = useTranslation('partner');
  const none = t('companySetting.none');

  const renderPartner = ({ id, code }: ICodedRef) => (
    <GridCell type="link">
      <Link to={getPartnerPath(id)}>{code}</Link>
    </GridCell>
  );

  return (
    <GridRow>
      <GridCell>{formatVnDateTime(new Date(merge.mergedAt))}</GridCell>
      {renderPartner(merge.merged)}
      {renderPartner(merge.kept)}
      <GridCell>{formatPartnerMergeBasis(merge, t)}</GridCell>
      <GridCell>{merge.confirmedBy?.name ?? none}</GridCell>
      <GridCell>{merge.verificationNote ?? none}</GridCell>
      <GridCell type="number">{formatVnNumber(merge.movedVoucherCount, 0)}</GridCell>
      <GridCell type="actions">
        <PartnerMergeSnapshotButton merge={merge} onOpenSnapshot={onOpenSnapshot} />
      </GridCell>
    </GridRow>
  );
};

/** The merges on a desktop (Figma 3426:1085199): the note takes what the other columns leave. */
export const PartnerMergeHistoryTable = ({
  merges,
  onOpenSnapshot,
}: IPartnerMergeHistoryListProps) => {
  const { t } = useTranslation('partner');

  return (
    <DataGrid className={styles.grid}>
      <GridHead>
        <GridRow>
          <GridHeaderCell className={styles.mergedAt}>
            {t('mergeHistory.column.mergedAt')}
          </GridHeaderCell>
          <GridHeaderCell className={styles.partner}>
            {t('mergeHistory.column.merged')}
          </GridHeaderCell>
          <GridHeaderCell className={styles.partner}>
            {t('mergeHistory.column.kept')}
          </GridHeaderCell>
          <GridHeaderCell className={styles.basis}>{t('mergeHistory.column.basis')}</GridHeaderCell>
          <GridHeaderCell className={styles.confirmedBy}>
            {t('mergeHistory.column.confirmedBy')}
          </GridHeaderCell>
          <GridHeaderCell>{t('mergeHistory.column.verificationNote')}</GridHeaderCell>
          <GridHeaderCell className={styles.movedVouchers} type="number">
            {t('mergeHistory.column.movedVouchers')}
          </GridHeaderCell>
          <GridHeaderCell
            aria-label={t('mergeHistory.column.snapshot')}
            className={styles.snapshot}
          />
        </GridRow>
      </GridHead>
      <GridBody>
        {merges.map((merge) => (
          <PartnerMergeHistoryRow key={merge.id} merge={merge} onOpenSnapshot={onOpenSnapshot} />
        ))}
      </GridBody>
    </DataGrid>
  );
};
