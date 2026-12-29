import { useTranslation } from 'react-i18next';

import { getCompanyShortName, useSessionQuery } from '@/features/auth';
import { useKeptRead, useOpenDialog, useTreeFolds } from '@/lib';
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
  const company = useSessionQuery().data?.activeCompany;
  const { selected, select } = useSelectedDepartment(tree.rows);
  const folds = useTreeFolds(tree.rows);
  // The dialogs of the row are in `DepartmentActions`; the page has one open at a time.
  const { dialog, open, close } = useOpenDialog<'create'>();
  const openCreate = (): void => open('create');
  const isEmpty = tree.rows.length === 0;
  const intro = t('page.subtitle', { company: company ? getCompanyShortName(company) : '' });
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
          <DepartmentEmptyState onCreate={tree.canCreate ? openCreate : undefined} />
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
      <CreateDepartmentDialog isOpen={dialog === 'create'} onClose={close} onSaved={folds.reveal} />
    </>
  );
};

/**
 * The department page of the working company (FIN-01 UC 4.7; Figma 736:295173, 824:15104,
 * 824:14879). Edit, stop using, use again, delete and the change history act on the row selected
 * on the tree. A viewer who may not write reads rule 6b under the title. The tree
 * read stays, with a dialog over it, while reading it again fails.
 */
export const DepartmentScreen = ({ loading, renderError }: IDepartmentScreenProps) => {
  const { data: tree, failure } = useKeptRead(useDepartmentTreeQuery());

  if (failure) return renderError({ onRetry: failure.onRetry, requestId: failure.requestId });
  if (!tree) return loading;
  return <DepartmentTreeView tree={tree} />;
};
