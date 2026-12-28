import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { ErrorState, ListSkeleton, PageTitle } from '@/components/common';
import { PermissionGate } from '@/features/access';
import { CashFlowScreen } from '@/features/cash-flow';
import { useBooksRefusalTitle } from '@/features/journal';

/** Placeholder rows while the lines load. */
const LOADING_ROWS = 6;

/**
 * "Dòng tiền" at `/ledger/cash-flow` (FIN-13 UC 4.14), for View of FIN-13 at the working company.
 * Anyone else is told why in the page's place, as on the "Kế toán" page (UC 4.14, 3b).
 */
export const CashFlowPage = () => {
  const { t } = useTranslation('cashFlow');
  const refusalTitle = useBooksRefusalTitle(EPermissionAction.View);

  return (
    <section>
      <PageTitle title={t('title')} />
      <PermissionGate
        action={EPermissionAction.View}
        module={EAuditModule.Fin13}
        refusalTitle={refusalTitle}
      >
        <CashFlowScreen
          loading={<ListSkeleton rows={LOADING_ROWS} />}
          renderError={({ onRetry, requestId }) => (
            <ErrorState onRetry={onRetry} requestId={requestId} />
          )}
        />
      </PermissionGate>
    </section>
  );
};
