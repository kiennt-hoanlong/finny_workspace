import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { useLocation, useParams } from 'react-router';

import { ErrorState, ListSkeleton, NotFoundState, PageTitle } from '@/components/common';
import { PermissionGate } from '@/features/access';
import { AccountingPeriodScreen, fiscalYearNoticeStateSchema } from '@/features/fiscal-year';

import styles from './admin-page.module.css';
import { useCatalogRefusalTitle } from './use-catalog-refusal-title';

/** Placeholder rows while the periods load: a year has twelve of them, as a rule. */
const LOADING_ROWS = 12;

/**
 * "Danh mục › Năm và kỳ › 2027" (FIN-02 UC 4.3 bước 7; Figma 752:24732): the periods of one year,
 * for View of FIN-02 at the working company.
 */
export const FiscalYearPeriodsPage = () => {
  const { t } = useTranslation('fiscalYear');
  const { id } = useParams();
  const refusalTitle = useCatalogRefusalTitle();
  // What "Mở năm tài chính" says on the way here; anything else in the state is not ours.
  const arrival = fiscalYearNoticeStateSchema.safeParse(useLocation().state);

  return (
    <section className={styles.page}>
      <PageTitle title={t('page.title')} />
      <PermissionGate
        action={EPermissionAction.View}
        module={EAuditModule.Fin02}
        refusalTitle={refusalTitle}
      >
        {id === undefined ? (
          <NotFoundState />
        ) : (
          <AccountingPeriodScreen
            loading={<ListSkeleton rows={LOADING_ROWS} />}
            notFound={<NotFoundState />}
            notices={arrival.success ? arrival.data.notices : []}
            yearId={id}
            renderError={({ onRetry, requestId }) => (
              <ErrorState onRetry={onRetry} requestId={requestId} />
            )}
          />
        )}
      </PermissionGate>
    </section>
  );
};
