import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { ErrorState, ListSkeleton, PageTitle } from '@/components/common';
import { PermissionGate } from '@/features/access';
import { useBooksRefusalTitle } from '@/features/journal';
import { PartyBalancesScreen } from '@/features/ledger';

/** Placeholder rows while the table loads. */
const LOADING_ROWS = 4;

/**
 * "Kế toán › Số dư › Số dư theo đối tượng" (FIN-13 UC 4.8 bước 5), for View of FIN-13 at the
 * working company.
 */
export const PartyBalancesPage = () => {
  const { t } = useTranslation('ledger');
  const refusalTitle = useBooksRefusalTitle(EPermissionAction.View);

  return (
    <section>
      <PageTitle title={t('partyBalances.title')} />
      <PermissionGate
        action={EPermissionAction.View}
        module={EAuditModule.Fin13}
        refusalTitle={refusalTitle}
      >
        <PartyBalancesScreen
          loading={<ListSkeleton rows={LOADING_ROWS} />}
          renderError={({ onRetry, requestId }) => (
            <ErrorState onRetry={onRetry} requestId={requestId} />
          )}
        />
      </PermissionGate>
    </section>
  );
};
