import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { ErrorState, ListSkeleton, PageTitle } from '@/components/common';
import { PermissionGate } from '@/features/access';
import { useBooksRefusalTitle } from '@/features/journal';
import { TrialBalanceScreen } from '@/features/ledger';

/** Placeholder rows while the table loads. */
const LOADING_ROWS = 8;

/**
 * "Kế toán › Số dư › Bảng cân đối số phát sinh" (FIN-13 UC 4.8 bước 1 to 4), for View of FIN-13
 * at the working company.
 */
export const TrialBalancePage = () => {
  const { t } = useTranslation('ledger');
  const refusalTitle = useBooksRefusalTitle(EPermissionAction.View);

  return (
    <section>
      <PageTitle title={t('trialBalance.title')} />
      <PermissionGate
        action={EPermissionAction.View}
        module={EAuditModule.Fin13}
        refusalTitle={refusalTitle}
      >
        <TrialBalanceScreen
          loading={<ListSkeleton rows={LOADING_ROWS} />}
          renderError={({ onRetry, requestId }) => (
            <ErrorState onRetry={onRetry} requestId={requestId} />
          )}
        />
      </PermissionGate>
    </section>
  );
};
