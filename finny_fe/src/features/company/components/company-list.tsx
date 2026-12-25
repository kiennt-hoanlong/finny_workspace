import { useTranslation } from 'react-i18next';

import { isApiError } from '@/lib';

import { useCompaniesQuery } from '../hooks';
import { CompanyEvidenceFilter } from './company-evidence-filter';
import { CompanySection } from './company-section';
import { CompanyStatusFilter } from './company-status-filter';
import { CompanyTable } from './company-table';
import styles from './company.module.css';

import type { ICompanyListProps } from '../types';

/**
 * The companies of the group under the filters, in the order of their codes (FIN-01 UC
 * 4.6, step 1; Figma 822:11343). An empty list has no line of its own: the design draws none.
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
          <CompanyTable companies={query.data.items} />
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
