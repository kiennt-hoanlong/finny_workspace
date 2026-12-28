import { useTranslation } from 'react-i18next';

import { isApiError } from '@/lib';
import { cn } from '@mindra-ui';

import { useCompaniesQuery, useCompanyListParams } from '../hooks';
import { CompanyEvidenceFilter } from './company-evidence-filter';
import { CompanySection } from './company-section';
import { CompanyStatusFilter } from './company-status-filter';
import { CompanyTable } from './company-table';
import styles from './company.module.css';

import type { ICompanyListProps } from '../types';

/**
 * The companies of the group under the filters, in the order of their codes (FIN-01 UC
 * 4.6, step 1; Figma 822:11343). Filters that leave no company say that nothing matches.
 */
export const CompanyList = ({ loading, renderError }: ICompanyListProps) => {
  const { t } = useTranslation(['company', 'common']);
  const [{ status, evidenceMissing }] = useCompanyListParams();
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
    const { items, meta } = query.data;
    // An empty list kept from the filter before would be told with the sentence of the new one.
    if (query.isPlaceholderData && items.length === 0) return loading;
    const isFiltered = status !== null || evidenceMissing;
    return (
      <CompanySection note={t('list.count', { count: meta.total })} title={t('list.cardTitle')}>
        <div aria-busy={query.isFetching} className={styles.tableScroll}>
          {isFiltered && items.length === 0 ? (
            <p className={cn(styles.empty, 'mindra-text-sm-regular')}>{t('common:list.noMatch')}</p>
          ) : (
            <CompanyTable companies={items} />
          )}
        </div>
      </CompanySection>
    );
  };

  return (
    <>
      <div className={styles.filters}>
        <CompanyStatusFilter />
        <CompanyEvidenceFilter />
      </div>
      {renderContent()}
    </>
  );
};
