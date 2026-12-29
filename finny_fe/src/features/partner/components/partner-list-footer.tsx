import { useTranslation } from 'react-i18next';

import { cn, formatVnNumber, getPageRange } from '@mindra-ui';

import { PARTNER_LIST_PAGE_SIZE } from '../search-params';
import { usePartnerListParams } from '../use-partner-list';
import styles from './partner-list-footer.module.css';
import { PartnerPager } from './partner-pager';

import type { IPaginationMeta } from '@finny/shared';

interface IPartnerListFooterProps {
  meta: IPaginationMeta;
  onPageChange: (page: number) => void;
}

/** Line under the table (Figma 191:905): the rows shown and their order, then the pages. */
export const PartnerListFooter = ({ meta, onPageChange }: IPartnerListFooterProps) => {
  const { t } = useTranslation('partner');
  const [{ sort, direction }] = usePartnerListParams();
  const { from, to } = getPageRange(meta.page, PARTNER_LIST_PAGE_SIZE, meta.total);

  return (
    <div className={styles.footer}>
      <p className={cn(styles.summary, 'mindra-text-xs-regular')}>
        {t('list.footer', {
          from: formatVnNumber(from, 0),
          to: formatVnNumber(to, 0),
          total: formatVnNumber(meta.total, 0),
          pageSize: PARTNER_LIST_PAGE_SIZE,
          order: t(`list.order.${sort}.${direction}`),
        })}
      </p>
      <PartnerPager isAlwaysShown meta={meta} onPageChange={onPageChange} />
    </div>
  );
};
