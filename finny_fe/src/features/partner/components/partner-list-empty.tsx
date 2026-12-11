import { useTranslation } from 'react-i18next';

import { Button, cn } from '@mindra-ui';

import styles from './partner-list-empty.module.css';

import type { ReactElement } from 'react';

interface IPartnerListEmptyProps {
  /** A line in bold over `message`, e.g. "Không tìm thấy đối tác phù hợp" (UC 4.1 3a). */
  title?: string;
  /**
   * What the empty list means, e.g. "Chưa có đối tác nào đang dùng"; under a `title`, what to do
   * next, e.g. "Hãy thử từ khóa khác".
   */
  message: string;
  /**
   * "Xoá bộ lọc", for a search, a filter or a page past the last one that hides rows which exist.
   * Left out, the list is empty in its default view and there is nothing to clear.
   */
  onClearFilters?: () => void;
  /** Another way on, beside "Xoá bộ lọc", e.g. "Thêm đối tác" for whoever may create partners. */
  action?: ReactElement;
}

/** Body of a result card of the partner pages when no row comes back. */
export const PartnerListEmpty = ({
  title,
  message,
  onClearFilters,
  action,
}: IPartnerListEmptyProps) => {
  const { t } = useTranslation('partner');
  const hasActions = onClearFilters !== undefined || action !== undefined;

  return (
    <div className={styles.empty}>
      {title ? <p className={cn(styles.title, 'mindra-text-sm-semibold')}>{title}</p> : null}
      <p className="mindra-text-sm-regular">{message}</p>
      {hasActions ? (
        <div className={styles.actions}>
          {onClearFilters ? (
            <Button onClick={onClearFilters} size="sm" variant="outline">
              {t('list.clearFilters')}
            </Button>
          ) : null}
          {action}
        </div>
      ) : null}
    </div>
  );
};
