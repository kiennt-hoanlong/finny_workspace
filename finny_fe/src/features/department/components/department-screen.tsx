import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { getCompanyShortName, useSessionQuery } from '@/features/auth';
import { isApiError, useTreeFolds } from '@/lib';
import { Card, cn } from '@mindra-ui';

import { useDepartmentTreeQuery, useSelectedDepartment } from '../hooks';
import { CreateDepartmentDialog } from './create-department-dialog';
import { DepartmentActions } from './department-actions';
import { DepartmentEmptyState } from './department-empty-state';
import { DepartmentTreeTable } from './department-tree-table';
import styles from './department.module.css';

import type { IDepartmentTree } from '@finny/shared';

import type { IDepartmentScreenProps } from '../types';

/** The title, the buttons and the tree, once the tree is here. */
const DepartmentTreeView = ({ tree }: { tree: IDepartmentTree }) => {
  const { t } = useTranslation('department');
  const activeCompany = useSessionQuery().data?.activeCompany;
  const company = activeCompany ? getCompanyShortName(activeCompany) : '';
  const { selected, select } = useSelectedDepartment(tree.rows);
  const folds = useTreeFolds(tree.rows);
  const [isCreating, setIsCreating] = useState(false);
  const openCreate = (): void => setIsCreating(true);
  const isEmpty = tree.rows.length === 0;
  const intro = t('page.subtitle', { company });
  // The sentence about the row buttons needs rows to select (Figma 824:15104).
  const subtitle = isEmpty ? intro : `${intro} ${t('page.subtitleActions')}`;

  return (
    <>
      <header className={styles.header}>
        <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>{t('page.title')}</h1>
        <DepartmentActions
          canCreate={tree.canCreate}
          onCreate={openCreate}
          onDeleted={() => select(null)}
          onEdited={folds.reveal}
          selected={selected}
        />
      </header>
      <p className={cn(styles.subtitle, 'mindra-text-sm-regular')}>{subtitle}</p>
      {tree.canCreate ? null : (
        <p className={cn(styles.subtitle, 'mindra-text-xs-regular')}>{t('page.viewOnly')}</p>
      )}
      <Card className={styles.tableCard}>
        {isEmpty ? (
          <DepartmentEmptyState
            company={company}
            onCreate={tree.canCreate ? openCreate : undefined}
          />
        ) : (
          <>
            <header className={styles.cardHeader}>
              <h2 className={cn(styles.cardTitle, 'mindra-text-base-semibold')}>
                {t('page.title')}
              </h2>
              <span className={cn(styles.subtitle, 'mindra-text-xs-regular')}>
                {t('page.count', { count: tree.rows.length })}
              </span>
            </header>
            <div className={styles.tableScroll}>
              <DepartmentTreeTable
                closedIds={folds.closedIds}
                onSelect={select}
                onToggle={folds.toggle}
                rows={tree.rows}
                selectedId={selected?.id}
              />
            </div>
          </>
        )}
      </Card>
      <CreateDepartmentDialog
        isOpen={isCreating}
        onClose={() => setIsCreating(false)}
        onSaved={folds.reveal}
      />
    </>
  );
};

/**
 * The department page of the working company (FIN-01 UC 4.7; Figma 736:295173, 824:15104,
 * 824:14879). Edit, stop using, use again, delete and the change history act on the row selected
 * on the tree. A viewer who may not write reads rule 6b under the title.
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
