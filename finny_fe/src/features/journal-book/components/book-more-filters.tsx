import { useTranslation } from 'react-i18next';

import { Button, Popover } from '@mindra-ui';

import styles from './book-toolbar.module.css';

import type { ReactNode } from 'react';

interface IBookMoreFiltersProps {
  /** How many of its boxes narrow the book. */
  total: number;
  /** The boxes, read only once the panel opens. */
  children: ReactNode;
  className?: string;
}

/**
 * "Bộ lọc khác" at the end of the filters of a book (Figma 3424:604283, 3424:604292): a button that
 * counts the boxes in use, and the panel of boxes it opens.
 */
export const BookMoreFilters = ({ total, children, className }: IBookMoreFiltersProps) => {
  const { t } = useTranslation('journalBook');
  return (
    <Popover
      isScrollable
      align="end"
      className={styles.morePanel}
      label={t('moreFilters.title')}
      trigger={
        <Button className={className} type="button" variant="outline">
          {total > 0 ? t('moreFilters.titleOn', { total }) : t('moreFilters.title')}
        </Button>
      }
    >
      {children}
    </Popover>
  );
};
