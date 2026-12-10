import { useTranslation } from 'react-i18next';

import { Button } from '@mindra-ui';

import styles from './partner-list-empty.module.css';

interface IPartnerListEmptyProps {
  /** What the empty list means, e.g. "Chưa có đối tác nào đang dùng". */
  message: string;
  /**
   * "Xoá bộ lọc", for a search, a filter or a page past the last one that hides rows which exist.
   * Left out, the list is empty in its default view and there is nothing to clear.
   */
  onClearFilters?: () => void;
}

/** Body of a result card of the partner pages when no row comes back. */
export const PartnerListEmpty = ({ message, onClearFilters }: IPartnerListEmptyProps) => {
  const { t } = useTranslation('partner');

  return (
    <div className={styles.empty}>
      <p className="mindra-text-sm-regular">{message}</p>
      {onClearFilters ? (
        <Button onClick={onClearFilters} size="sm" variant="outline">
          {t('list.clearFilters')}
        </Button>
      ) : null}
    </div>
  );
};
