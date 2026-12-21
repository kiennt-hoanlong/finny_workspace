import { useTranslation } from 'react-i18next';

import { cn, formatVnNumber } from '@mindra-ui';

import { formatPartnerMergeAliases, formatVoucherCounts } from '../format';
import styles from './partner-merge-card.module.css';
import { PartnerSectionCard } from './partner-section-card';

import type { IPartnerMergeImpact } from '@finny/shared';

interface IPartnerMergeImpactCardProps {
  /** What the merge does with the partner merged away. */
  impact: IPartnerMergeImpact;
  /** Code of the partner kept, which takes the other names. */
  keptCode: string;
  /** Only a user who can decide gets the note on balances and the advice on posted vouchers. */
  canDecide: boolean;
}

/**
 * Card "Khi xác nhận gộp" of design 4.9: what a merge would move to the partner kept. It follows
 * the choice of the partner to keep without asking the server, which sent both outcomes.
 */
export const PartnerMergeImpactCard = ({
  impact: { unpostedVouchers, postedVoucherCount, aliasesAdded },
  keptCode,
  canDecide,
}: IPartnerMergeImpactCardProps) => {
  const { t } = useTranslation('partner');
  const items = [
    { label: t('merge.impact.unpostedMoved'), value: formatVoucherCounts(unpostedVouchers, t) },
    { label: t('merge.impact.postedKept'), value: formatVnNumber(postedVoucherCount, 0) },
    {
      label: t('merge.impact.aliasesAdded', { code: keptCode }),
      value: formatPartnerMergeAliases(aliasesAdded, t),
    },
  ];

  return (
    <PartnerSectionCard
      note={canDecide ? t('merge.impact.note') : undefined}
      title={t('merge.impact.title')}
    >
      <dl className={cn(styles.list, styles.grid)}>
        {items.map(({ label, value }) => (
          <div key={label} className={styles.item}>
            <dt className={cn(styles.label, 'mindra-text-xs-regular')}>{label}</dt>
            <dd className={cn(styles.value, 'mindra-text-sm-medium')}>{value}</dd>
          </div>
        ))}
      </dl>
      {canDecide ? (
        <p className={cn(styles.advice, 'mindra-text-xs-regular')}>{t('merge.impact.advice')}</p>
      ) : null}
    </PartnerSectionCard>
  );
};
