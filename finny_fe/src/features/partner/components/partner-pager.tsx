import { useTranslation } from 'react-i18next';

import { Button, cn } from '@mindra-ui';

import styles from './partner-pager.module.css';

import type { IPaginationMeta } from '@finny/shared';

interface IPartnerPagerProps {
  meta: IPaginationMeta;
  onPageChange: (page: number) => void;
  /** Names the list, when a screen has two of them. "Chuyển trang" otherwise. */
  label?: string;
  className?: string;
}

/**
 * Previous and next page under a list of the partner pages. The designs draw one page of each
 * list, so this is not from them. It shows when there is more than one page, and on a page past
 * the last one, where what it held was decided or deleted meanwhile: "Trước" leads back.
 */
export const PartnerPager = ({ meta, onPageChange, label, className }: IPartnerPagerProps) => {
  const { t } = useTranslation('partner');
  const pageCount = Math.max(1, meta.totalPages);

  if (pageCount <= 1 && meta.page <= 1) return null;

  return (
    <nav aria-label={label ?? t('list.pagination')} className={cn(styles.pager, className)}>
      <Button
        disabled={meta.page <= 1}
        onClick={() => onPageChange(Math.min(meta.page - 1, pageCount))}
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
  );
};
