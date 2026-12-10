import { isApiError } from '@/lib';
import { Card } from '@mindra-ui';

import { useCompaniesQuery } from '../hooks';
import { CompanyTable } from './company-table';
import styles from './company.module.css';

import type { ICompanyListProps } from '../types';

/**
 * Every company of the group, in the order of their codes (FIN-01 UC 4.6, step 1). An empty list
 * has no line of its own: the design draws none.
 */
export const CompanyList = ({ loading, renderError }: ICompanyListProps) => {
  const query = useCompaniesQuery();

  const handleRetry = (): void => {
    void query.refetch();
  };

  if (query.isPending) return loading;
  if (query.isError) {
    const requestId = isApiError(query.error) ? query.error.requestId : undefined;
    return renderError({ onRetry: handleRetry, requestId });
  }
  return (
    <Card aria-busy={query.isFetching} className={styles.tableCard}>
      <div className={styles.tableScroll}>
        <CompanyTable companies={query.data.items} />
      </div>
    </Card>
  );
};
