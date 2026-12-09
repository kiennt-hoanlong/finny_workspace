import { useTranslation } from 'react-i18next';

import { Button, cn, formatVnNumber, getPageRange } from '@mindra-ui';

import { PARTNER_LIST_PAGE_SIZE } from '../search-params';
import styles from './partner-list-footer.module.css';

import type { IPaginationMeta } from '@finny/shared';

interface IPartnerListFooterProps {
  meta: IPaginationMeta;
  onPageChange: (page: number) => void;
}

/**
 * Line under the table (Figma 191:905). The design draws one page only, so the page buttons,
 * shown when there is more than one page, are not from the design.
 */
export const PartnerListFooter = ({ meta, onPageChange }: IPartnerListFooterProps) => {
  const { t } = useTranslation('partner');
  const { from, to } = getPageRange(meta.page, PARTNER_LIST_PAGE_SIZE, meta.total);
  const pageCount = Math.max(1, meta.totalPages);

  return (
    <div className={styles.footer}>
      <p className={cn(styles.summary, 'mindra-text-xs-regular')}>
        {t('list.footer', {
          from: formatVnNumber(from, 0),
          to: formatVnNumber(to, 0),
          total: formatVnNumber(meta.total, 0),
          pageSize: PARTNER_LIST_PAGE_SIZE,
        })}
      </p>
      {pageCount > 1 ? (
        <nav aria-label={t('list.pagination')} className={styles.pager}>
          <Button
            disabled={meta.page <= 1}
            onClick={() => onPageChange(meta.page - 1)}
            size="sm"
            variant="outline"
          >
            {t('list.previous')}
          </Button>
          <span className="mindra-text-xs-regular">
            {t('list.page', { page: meta.page, total: pageCount })}
          </span>
          <Button
            disabled={meta.page >= pageCount}
            onClick={() => onPageChange(meta.page + 1)}
            size="sm"
            variant="outline"
          >
            {t('list.next')}
          </Button>
        </nav>
      ) : null}
    </div>
  );
};
