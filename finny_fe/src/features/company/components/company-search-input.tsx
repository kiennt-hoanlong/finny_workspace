import { COMPANY_SEARCH_MAX_LENGTH } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { SearchInput } from '@mindra-ui';

import { useCompanyListParams } from '../hooks';
import styles from './company.module.css';

/** The search of the company list: by code, name or tax code (FIN-01 Bảng 3.8). */
export const CompanySearchInput = () => {
  const { t } = useTranslation('company');
  const { t: tCommon } = useTranslation('common');
  const [{ q }, setParams] = useCompanyListParams();

  return (
    <SearchInput
      className={styles.search}
      label={t('list.search')}
      maxLength={COMPANY_SEARCH_MAX_LENGTH}
      value={q}
      cutNote={tCommon('input.cut', {
        field: t('list.searchField'),
        max: COMPANY_SEARCH_MAX_LENGTH,
      })}
      onSearch={(text) => {
        void setParams({ q: text || null });
      }}
    />
  );
};
