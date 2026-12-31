import { useTranslation } from 'react-i18next';

import { useKeptRead } from '@/lib';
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
 * (FIN-01 UC 4.6, step 1; Bảng 3.8; Figma 822:11343). The companies read stay while reading them
 * again fails.
 */
export const CompanyList = ({ loading, renderError }: ICompanyListProps) => {
  const { t } = useTranslation('company');
  const { data, failure, isReading } = useKeptRead(useCompaniesQuery());

  const renderContent = () => {
    if (failure) return renderError({ onRetry: failure.onRetry, requestId: failure.requestId });
    if (!data) return loading;
    return (
      <CompanySection
        note={t('list.count', { count: data.meta.total })}
        title={t('list.cardTitle')}
      >
        <div aria-busy={isReading} className={styles.tableScroll}>
          {data.items.length > 0 ? (
            <CompanyTable companies={data.items} />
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
