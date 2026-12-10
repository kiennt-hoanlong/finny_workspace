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
 *
 * At either end the button only looks held (`aria-disabled`): a `disabled` button drops the focus
 * to the page, under a user who just reached that end with the keyboard. A click on it does
 * nothing.
 */
export const PartnerPager = ({ meta, onPageChange, label, className }: IPartnerPagerProps) => {
  const { t } = useTranslation('partner');
  const pageCount = Math.max(1, meta.totalPages);
  const isFirst = meta.page <= 1;
  const isLast = meta.page >= pageCount;

  if (pageCount <= 1 && isFirst) return null;

  const goToPrevious = () => {
    if (!isFirst) onPageChange(Math.min(meta.page - 1, pageCount));
  };
  const goToNext = () => {
    if (!isLast) onPageChange(meta.page + 1);
  };

  return (
    <nav aria-label={label ?? t('list.pagination')} className={cn(styles.pager, className)}>
      <Button
        aria-disabled={isFirst || undefined}
        className={styles.step}
        onClick={goToPrevious}
        size="sm"
        variant="outline"
      >
        {t('list.previous')}
      </Button>
      {/* The button keeps the focus: a screen reader hears the new page from here (WCAG 4.1.3). */}
      <span className="mindra-text-xs-regular" role="status">
        {t('list.page', { page: meta.page, total: pageCount })}
      </span>
      <Button
        aria-disabled={isLast || undefined}
        className={styles.step}
        onClick={goToNext}
        size="sm"
        variant="outline"
      >
        {t('list.next')}
      </Button>
    </nav>
  );
};
