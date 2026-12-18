import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { ErrorState, ListSkeleton, PageTitle } from '@/components/common';
import { PermissionGate } from '@/features/access';
import { AccountingRefusal } from '@/features/journal';
import { AccountLedgerScreen } from '@/features/ledger';

/** Placeholder rows while the ledger loads. */
const LOADING_ROWS = 8;

/**
 * "Kế toán › Sổ sách › Sổ cái" (FIN-13 UC 4.7 bước 3, UC 4.9 bước 2), for View of FIN-13 at the
 * working company.
 */
export const GeneralLedgerPage = () => {
  const { t } = useTranslation('ledger');

  return (
    <section>
      <PageTitle title={t('generalLedger.title')} />
      <PermissionGate
        action={EPermissionAction.View}
        fallback={<AccountingRefusal />}
        module={EAuditModule.Fin13}
      >
        <AccountLedgerScreen
          kind="general"
          loading={<ListSkeleton rows={LOADING_ROWS} />}
          renderError={({ onRetry, requestId }) => (
            <ErrorState onRetry={onRetry} requestId={requestId} />
          )}
        />
      </PermissionGate>
    </section>
  );
};
