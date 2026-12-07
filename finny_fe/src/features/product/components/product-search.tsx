import { PRODUCT_SEARCH_MAX_LENGTH } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Input } from '@mindra-ui';

import { useProductFilter } from '../hooks';
import styles from './product-search.module.css';

export const ProductSearch = () => {
  const { t } = useTranslation(['product']);
  const [{ q }, setFilter] = useProductFilter();

  return (
    <Input
      aria-label={t('list.search')}
      className={styles.search}
      maxLength={PRODUCT_SEARCH_MAX_LENGTH}
      placeholder={t('list.search')}
      type="search"
      value={q}
      onChange={(event) => {
        void setFilter({ q: event.target.value || null, page: null });
      }}
    />
  );
};
