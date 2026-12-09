import { useTranslation } from 'react-i18next';

import { Button } from '@mindra-ui';

import styles from './partner-list-empty.module.css';

interface IPartnerListEmptyProps {
  /** A search, a filter or a page past the last one hides partners that exist. */
  narrowed: boolean;
  onClearFilters: () => void;
}

/** Body of the result card when no partner comes back. */
export const PartnerListEmpty = ({ narrowed, onClearFilters }: IPartnerListEmptyProps) => {
  const { t } = useTranslation('partner');

  if (!narrowed) {
    return (
      <div className={styles.empty}>
        <p className="mindra-text-sm-regular">{t('list.empty')}</p>
      </div>
    );
  }

  return (
    <div className={styles.empty}>
      <p className="mindra-text-sm-regular">{t('list.noMatch')}</p>
      <Button onClick={onClearFilters} size="sm" variant="outline">
        {t('list.clearFilters')}
      </Button>
    </div>
  );
};
