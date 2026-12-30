import { useTranslation } from 'react-i18next';

import {
  BREAKPOINT_QUERIES,
  cn,
  DataGrid,
  formatIsoAsVnDate,
  formatVnNumber,
  GridBody,
  GridCell,
  GridHead,
  GridHeaderCell,
  GridRow,
  useMediaQuery,
} from '@mindra-ui';

import styles from './partner-moved-vouchers-card.module.css';
import { PartnerSectionCard } from './partner-section-card';

import type { IPartnerMovedVoucher } from '@finny/shared';

interface IPartnerMovedVoucherListProps {
  vouchers: IPartnerMovedVoucher[];
}

/** From a tablet up (Figma 3426:1090778): the amount takes what the other columns leave. */
const PartnerMovedVoucherTable = ({ vouchers }: IPartnerMovedVoucherListProps) => {
  const { t } = useTranslation('partner');

  return (
    <DataGrid className={styles.grid}>
      <GridHead>
        <GridRow>
          <GridHeaderCell className={styles.type}>
            {t('mergeHistory.voucher.column.type')}
          </GridHeaderCell>
          <GridHeaderCell className={styles.number}>
            {t('mergeHistory.voucher.column.number')}
          </GridHeaderCell>
          <GridHeaderCell className={styles.date}>
            {t('mergeHistory.voucher.column.date')}
          </GridHeaderCell>
          <GridHeaderCell type="number">{t('mergeHistory.voucher.column.amount')}</GridHeaderCell>
          <GridHeaderCell className={styles.company}>
            {t('mergeHistory.voucher.column.company')}
          </GridHeaderCell>
        </GridRow>
      </GridHead>
      <GridBody>
        {vouchers.map((voucher) => (
          <GridRow key={voucher.id}>
            <GridCell>{voucher.voucherType ?? t('merge.impact.noVoucherType')}</GridCell>
            <GridCell>{voucher.number ?? t('companySetting.none')}</GridCell>
            <GridCell>{formatIsoAsVnDate(voucher.postingDate)}</GridCell>
            <GridCell type="number">{formatVnNumber(voucher.amount, 0)}</GridCell>
            <GridCell>{voucher.companyName}</GridCell>
          </GridRow>
        ))}
      </GridBody>
    </DataGrid>
  );
};

/** On a phone (not drawn): an item each. */
const PartnerMovedVoucherItems = ({ vouchers }: IPartnerMovedVoucherListProps) => {
  const { t } = useTranslation('partner');

  return (
    <ul className={styles.list}>
      {vouchers.map(({ id, voucherType, number, postingDate, amount, companyName }) => (
        <li key={id} className={styles.item}>
          <p className={cn(styles.title, 'mindra-text-sm-medium')}>
            {[voucherType ?? t('merge.impact.noVoucherType'), number].filter(Boolean).join(' ')}
          </p>
          <p className={cn(styles.details, 'mindra-text-xs-regular')}>
            {[formatIsoAsVnDate(postingDate), formatVnNumber(amount, 0), companyName].join(' · ')}
          </p>
        </li>
      ))}
    </ul>
  );
};

interface IPartnerMovedVouchersCardProps extends IPartnerMovedVoucherListProps {
  keptCode: string;
  /** How many moved, listed or not. */
  total: number;
  /** Those the list leaves out: deleted since, or at a company the user does not view. */
  unlistedCount: number;
}

/** The vouchers not posted yet that a merge moved to the partner kept, as they stand now. */
export const PartnerMovedVouchersCard = ({
  keptCode,
  total,
  unlistedCount,
  vouchers,
}: IPartnerMovedVouchersCardProps) => {
  const { t } = useTranslation('partner');
  const isTablet = useMediaQuery(BREAKPOINT_QUERIES.tablet);
  const PartnerMovedVoucherList = isTablet ? PartnerMovedVoucherTable : PartnerMovedVoucherItems;

  const formatCount = (key: 'count' | 'unlisted', count: number): string =>
    t(`mergeHistory.voucher.${key}`, { count, total: formatVnNumber(count, 0) });

  return (
    <PartnerSectionCard
      isFlush
      isInDialog
      note={total > 0 ? formatCount('count', total) : undefined}
      title={t('mergeHistory.voucher.title', { code: keptCode })}
    >
      {vouchers.length > 0 ? <PartnerMovedVoucherList vouchers={vouchers} /> : null}
      {total === 0 ? <p className={styles.line}>{t('mergeHistory.voucher.none')}</p> : null}
      {unlistedCount > 0 ? (
        <p className={styles.line}>{formatCount('unlisted', unlistedCount)}</p>
      ) : null}
    </PartnerSectionCard>
  );
};
