import { useTranslation } from 'react-i18next';

import { Button, cn, formatVnNumber } from '@mindra-ui';

import { PartnerPageBox } from './partner-page-box';
import styles from './partner-pager.module.css';

import type { IPaginationMeta } from '@finny/shared';

interface IPartnerPagerProps {
  meta: IPaginationMeta;
  onPageChange: (page: number) => void;
  /** Names the list, when a screen has two of them. "Chuyển trang" otherwise. */
  label?: string;
  className?: string;
  /** Shows under a list of one page too, as the design of the directory draws it. */
  isAlwaysShown?: boolean;
}

/**
 * "Trước", the page box and "Sau" under a list of the partner pages (UC 4.1 step 1, Figma
 * 738:9643). It shows when there is more than one page, and on a page past the last one, where what
 * it held was decided or deleted meanwhile: "Trước" leads back.
 *
 * At either end the button only looks held (`aria-disabled`): a `disabled` button drops the focus
 * to the page, under a user who just reached that end with the keyboard. A click on it does
 * nothing.
 */
export const PartnerPager = ({
  meta,
  onPageChange,
  label,
  className,
  isAlwaysShown = false,
}: IPartnerPagerProps) => {
  const { t } = useTranslation('partner');
  const pageCount = Math.max(1, meta.totalPages);
  const isFirst = meta.page <= 1;
  const isLast = meta.page >= pageCount;

  if (pageCount <= 1 && isFirst && !isAlwaysShown) return null;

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
        aria-label={t('list.previous')}
        className={styles.step}
        onClick={goToPrevious}
        size="sm"
        variant="outline"
      >
        {t('list.pager.previous')}
      </Button>
      <PartnerPageBox onPageChange={onPageChange} page={meta.page} pageCount={pageCount} />
      <span aria-hidden="true" className="mindra-text-xs-regular">
        {t('list.pager.total', { count: pageCount, total: formatVnNumber(pageCount, 0) })}
      </span>
      {/* The button keeps the focus: a screen reader hears the new page from here (WCAG 4.1.3). */}
      <span className={styles.srOnly} role="status">
        {t('list.page', { page: meta.page, total: pageCount })}
      </span>
      <Button
        aria-disabled={isLast || undefined}
        aria-label={t('list.next')}
        className={styles.step}
        onClick={goToNext}
        size="sm"
        variant="outline"
      >
        {t('list.pager.next')}
      </Button>
    </nav>
  );
};
