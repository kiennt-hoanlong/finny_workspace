import { useTranslation } from 'react-i18next';

import { getCompanyShortName, useSessionQuery } from '@/features/auth';
import { isApiError } from '@/lib';
import { Card, cn } from '@mindra-ui';

import { hasRowActions } from '../format';
import { useDepartmentTreeQuery, useSelectedDepartment } from '../hooks';
import { DepartmentActions } from './department-actions';
import { DepartmentTreeTable } from './department-tree-table';
import styles from './department.module.css';

import type { IDepartmentTree } from '@finny/shared';

import type { IDepartmentScreenProps } from '../types';

/** The title, the buttons and the tree, once the tree is here. */
const DepartmentTreeView = ({ tree }: { tree: IDepartmentTree }) => {
  const { t } = useTranslation('department');
  const company = useSessionQuery().data?.activeCompany;
  const { selected, select } = useSelectedDepartment(tree.rows);
  const intro = t('page.subtitle', { company: company ? getCompanyShortName(company) : '' });
  const subtitle = hasRowActions(tree.rows) ? `${intro} ${t('page.subtitleActions')}` : intro;

  return (
    <>
      <header className={styles.header}>
        <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>{t('page.title')}</h1>
        <DepartmentActions
          canCreate={tree.canCreate}
          onDeleted={() => select(null)}
          selected={selected}
        />
      </header>
      <p className={cn(styles.subtitle, 'mindra-text-sm-regular')}>{subtitle}</p>
      <Card className={styles.tableCard}>
        <div className={styles.tableScroll}>
          <DepartmentTreeTable onSelect={select} rows={tree.rows} selectedId={selected?.id} />
        </div>
      </Card>
    </>
  );
};

/**
 * The department page of the working company (FIN-01 UC 4.7; Figma 736:295173). Edit, stop
 * using, delete and the change history act on the row selected on the tree.
 */
export const DepartmentScreen = ({ loading, renderError }: IDepartmentScreenProps) => {
  const query = useDepartmentTreeQuery();

  const handleRetry = (): void => {
    void query.refetch();
  };

  if (query.isPending) return loading;
  if (query.isError) {
    const requestId = isApiError(query.error) ? query.error.requestId : undefined;
    return renderError({ onRetry: handleRetry, requestId });
  }
  return <DepartmentTreeView tree={query.data} />;
};
