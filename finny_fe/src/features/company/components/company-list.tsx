import { useTranslation } from 'react-i18next';

import { isApiError } from '@/lib';
import { cn } from '@mindra-ui';

import { useCompaniesQuery } from '../hooks';
import { CompanyEvidenceFilter } from './company-evidence-filter';
import { CompanySearchInput } from './company-search-input';
import { CompanySection } from './company-section';
import { CompanyStatusFilter } from './company-status-filter';
import { CompanyTable } from './company-table';
import styles from './company.module.css';

import type { ICompanyListProps } from '../types';

/**
 * The companies of the group under the search and the filters, in the order of their codes
 * (FIN-01 UC 4.6, step 1; Bảng 3.8; Figma 822:11343).
 */
export const CompanyList = ({ loading, renderError }: ICompanyListProps) => {
  const { t } = useTranslation('company');
  const query = useCompaniesQuery();

  const handleRetry = (): void => {
    void query.refetch();
  };

  const renderContent = () => {
    if (query.isPending) return loading;
    if (query.isError) {
      const requestId = isApiError(query.error) ? query.error.requestId : undefined;
      return renderError({ onRetry: handleRetry, requestId });
    }
    return (
      <CompanySection
        note={t('list.count', { count: query.data.meta.total })}
        title={t('list.cardTitle')}
      >
        <div aria-busy={query.isFetching} className={styles.tableScroll}>
          {query.data.items.length > 0 ? (
            <CompanyTable companies={query.data.items} />
          ) : (
            <p className={cn(styles.empty, 'mindra-text-sm-regular')}>{t('list.noMatch')}</p>
          )}
        </div>
      </CompanySection>
    );
  };

  return (
    <>
      <div className={styles.filters}>
        <CompanySearchInput />
        <CompanyStatusFilter />
        <CompanyEvidenceFilter />
      </div>
      {renderContent()}
    </>
  );
};
