import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { ErrorState, ListSkeleton, PageTitle } from '@/components/common';
import { PermissionGate } from '@/features/access';
import { AccountingRefusal, useBooksRefusalTitle } from '@/features/journal';
import { PayrollImportsView } from '@/features/payroll-import';

/** Placeholder rows while the imports load. */
const LOADING_ROWS = 4;

/**
 * "Lương nhập bù" (FIN-13 UC 4.16 bước 1; design 4.16), for View of FIN-13 at the working company:
 * the payroll files taken in for the months before the cut-over, and the way to take one in.
 */
export const PayrollImportsPage = () => {
  const { t } = useTranslation('payrollImport');
  const refusalTitle = useBooksRefusalTitle(EPermissionAction.View);

  return (
    <section>
      <PageTitle title={t('list.title')} />
      <PermissionGate
        action={EPermissionAction.View}
        module={EAuditModule.Fin13}
        refusalTitle={refusalTitle}
      >
        <PayrollImportsView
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
