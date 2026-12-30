import { useTranslation } from 'react-i18next';

import { Button, cn } from '@mindra-ui';

import styles from './partner-list-empty.module.css';

import type { ReactElement } from 'react';

interface IPartnerListEmptyProps {
  icon?: ReactElement;
  /** A line in bold, e.g. "Không tìm thấy kết quả phù hợp" (UC 4.1 3a). */
  title?: string;
  /** What the empty list means, e.g. "Chưa có đối tác nào đang dùng". */
  message?: string;
  /**
   * "Xóa bộ lọc", for a list whose toolbar has no such button: a filter, or a page past the last one,
   * hides rows which exist.
   */
  onClearFilters?: () => void;
  /** Another way on, e.g. "Thêm đối tác" for whoever may create partners. */
  action?: ReactElement;
}

/** Body of a result card of the partner pages when no row comes back. */
export const PartnerListEmpty = ({
  icon,
  title,
  message,
  onClearFilters,
  action,
}: IPartnerListEmptyProps) => {
  const { t } = useTranslation('partner');
  const hasActions = onClearFilters !== undefined || action !== undefined;

  return (
    <div className={styles.empty}>
      {icon}
      {title ? <p className={cn(styles.title, 'mindra-text-sm-semibold')}>{title}</p> : null}
      {message ? <p className="mindra-text-sm-regular">{message}</p> : null}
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
