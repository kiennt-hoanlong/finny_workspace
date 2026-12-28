import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';

import { ErrorState, ListSkeleton, NotFoundState, PageTitle } from '@/components/common';
import { PermissionGate } from '@/features/access';
import { ExpenseItemDetailScreen } from '@/features/expense-item';

import styles from './admin-page.module.css';
import { useCatalogRefusalTitle } from './use-catalog-refusal-title';

/** Placeholder rows while the item loads. */
const LOADING_ROWS = 4;

/** The page of one expense item (FIN-02 UC 4.8, 4.9, Figma 673:155243). */
export const ExpenseItemDetailPage = () => {
  const { t } = useTranslation('expenseItem');
  const { id = '' } = useParams();
  const refusalTitle = useCatalogRefusalTitle();

  return (
    <section className={styles.page}>
      <PageTitle title={t('page.title')} />
      <PermissionGate
        action={EPermissionAction.View}
        module={EAuditModule.Fin02}
        refusalTitle={refusalTitle}
      >
        <ExpenseItemDetailScreen
          key={id}
          id={id}
          loading={<ListSkeleton rows={LOADING_ROWS} />}
          notFound={<NotFoundState />}
          renderError={({ onRetry, requestId }) => (
            <ErrorState onRetry={onRetry} requestId={requestId} />
          )}
        />
      </PermissionGate>
    </section>
  );
};
