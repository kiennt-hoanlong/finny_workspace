import { useTranslation } from 'react-i18next';

import { EmptyList } from '@/features/list-filter';
import { useKeptRead } from '@/lib';

import { useCompaniesQuery, useCompanyListParams } from '../hooks';
import { isCompanyListFiltered } from '../search-params';
import { CompanyEvidenceFilter } from './company-evidence-filter';
import { CompanySearchInput } from './company-search-input';
import { CompanySection } from './company-section';
import { CompanyStatusFilter } from './company-status-filter';
import { CompanyTable } from './company-table';
import styles from './company.module.css';

import type { ICompanyListProps } from '../types';

/**
 * The companies of the group under the search and the filters, in the order of their codes
 * (FIN-01 UC 4.6, step 1; Bảng 3.8; Figma 822:11343). The companies read stay while reading them
 * again fails.
 */
export const CompanyList = ({ loading, renderError, onCreate }: ICompanyListProps) => {
  const { t } = useTranslation('company');
  const [params] = useCompanyListParams();
  const query = useCompaniesQuery();
  const { data, failure, isReading } = useKeptRead(query);

  const renderContent = () => {
    if (failure) return renderError({ onRetry: failure.onRetry, requestId: failure.requestId });
    if (!data) return loading;
    // An empty list kept from the filter before would be told with the sentence of the new one.
    if (query.isPlaceholderData && data.items.length === 0) return loading;
    return (
      <CompanySection
        note={t('list.count', { count: data.meta.total })}
        title={t('list.cardTitle')}
      >
        <div aria-busy={isReading} className={styles.tableScroll}>
          {data.items.length > 0 ? (
            <CompanyTable companies={data.items} />
          ) : (
            <EmptyList
              createLabel={t('list.create')}
              isFiltered={isCompanyListFiltered(params)}
              onCreate={onCreate}
            />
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
