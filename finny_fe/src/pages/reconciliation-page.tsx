import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { ErrorState, ListSkeleton, PageTitle } from '@/components/common';
import { PermissionGate } from '@/features/access';
import { AccountingRefusal, useBooksRefusalTitle } from '@/features/journal';
import { ReconciliationView } from '@/features/reconciliation';

/** Placeholder rows while a list of the screen loads. */
const LOADING_ROWS = 4;

/**
 * "Đối soát số dư" at `/ledger/reconciliation` (FIN-13 UC 4.13), for View of FIN-13 at the working
 * company. Anyone else is told why in the page's place, as on the "Kế toán" page.
 */
export const ReconciliationPage = () => {
  const { t } = useTranslation('reconciliation');
  const refusalTitle = useBooksRefusalTitle(EPermissionAction.View);

  return (
    <section>
      <PageTitle title={t('title')} />
      <PermissionGate
        action={EPermissionAction.View}
        module={EAuditModule.Fin13}
        refusalTitle={refusalTitle}
      >
        <ReconciliationView
          forbidden={<AccountingRefusal />}
          loading={<ListSkeleton rows={LOADING_ROWS} />}
          renderError={({ onRetry, requestId }) => (
            <ErrorState onRetry={onRetry} requestId={requestId} />
          )}
        />
      </PermissionGate>
    </section>
  );
};
