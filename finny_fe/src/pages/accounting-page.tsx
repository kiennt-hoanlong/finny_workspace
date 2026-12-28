import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { ErrorState, ListSkeleton, PageTitle } from '@/components/common';
import { PermissionGate } from '@/features/access';
import { AccountingOverview, AccountingRefusal, useBooksRefusalTitle } from '@/features/journal';

/** Placeholder rows while the figures load. */
const LOADING_ROWS = 4;

/** "Kế toán" of the side menu (FIN-13 UC 4.7 bước 12), for View of FIN-13 at the working company. */
export const AccountingPage = () => {
  const { t } = useTranslation('journal');
  const refusalTitle = useBooksRefusalTitle(EPermissionAction.View);

  return (
    <section>
      <PageTitle title={t('overview.title')} />
      <PermissionGate
        action={EPermissionAction.View}
        module={EAuditModule.Fin13}
        refusalTitle={refusalTitle}
      >
        <AccountingOverview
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
