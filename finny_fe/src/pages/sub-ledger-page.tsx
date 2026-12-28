import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { ErrorState, ListSkeleton, PageTitle } from '@/components/common';
import { PermissionGate } from '@/features/access';
import { useBooksRefusalTitle } from '@/features/journal';
import { AccountLedgerScreen } from '@/features/ledger';

/** Placeholder rows while the ledger loads. */
const LOADING_ROWS = 8;

/**
 * "Kế toán › Sổ sách › Sổ chi tiết" (FIN-13 UC 4.7 bước 4, UC 4.9 bước 3), for View of FIN-13 at
 * the working company.
 */
export const SubLedgerPage = () => {
  const { t } = useTranslation('ledger');
  const refusalTitle = useBooksRefusalTitle(EPermissionAction.View);

  return (
    <section>
      <PageTitle title={t('subLedger.title')} />
      <PermissionGate
        action={EPermissionAction.View}
        module={EAuditModule.Fin13}
        refusalTitle={refusalTitle}
      >
        <AccountLedgerScreen
          kind="sub"
          loading={<ListSkeleton rows={LOADING_ROWS} />}
          renderError={({ onRetry, requestId }) => (
            <ErrorState onRetry={onRetry} requestId={requestId} />
          )}
        />
      </PermissionGate>
    </section>
  );
};
