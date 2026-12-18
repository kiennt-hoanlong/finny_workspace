import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { ErrorState, ListSkeleton, PageTitle } from '@/components/common';
import { PermissionGate } from '@/features/access';
import { FiscalYearScreen } from '@/features/fiscal-year';

import { AccountingRefusal } from './accounting-refusal';
import styles from './admin-page.module.css';

/** Placeholder rows while the years load. */
const LOADING_ROWS = 4;

/** "Danh mục › Năm và kỳ" (FIN-02 UC 4.3), for View of FIN-02 at the working company. */
export const FiscalYearsPage = () => {
  const { t } = useTranslation('fiscalYear');

  return (
    <section className={styles.page}>
      <PageTitle title={t('page.title')} />
      <PermissionGate
        action={EPermissionAction.View}
        fallback={<AccountingRefusal />}
        module={EAuditModule.Fin02}
      >
        <FiscalYearScreen
          loading={<ListSkeleton rows={LOADING_ROWS} />}
          renderError={({ onRetry, requestId }) => (
            <ErrorState onRetry={onRetry} requestId={requestId} />
          )}
        />
      </PermissionGate>
    </section>
  );
};
