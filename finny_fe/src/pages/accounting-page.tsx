import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { ErrorState, ListSkeleton, PageTitle } from '@/components/common';
import { PermissionGate } from '@/features/access';
import { useSessionQuery } from '@/features/auth';
import { AccountingOverview } from '@/features/journal';
import { Callout } from '@mindra-ui';

/** Placeholder rows while the figures load. */
const LOADING_ROWS = 4;

/**
 * FIN-13 mục 2.1: who may not see the books is told why, in the page's place. Whoever holds the
 * administrator role gets the sentence of FIN-02 UC 4.1 4b.
 */
const AccountingRefusal = () => {
  const { t } = useTranslation(['journal', 'account']);
  const session = useSessionQuery().data;
  const title =
    session?.isAdministrator === true
      ? t('account:error.administrator')
      : t('journal:overview.forbidden', { company: session?.activeCompany?.name ?? '' });
  return <Callout title={title} tone="destructive" />;
};

/** "Kế toán" of the side menu (FIN-13 UC 4.7 bước 12), for View of FIN-13 at the working company. */
export const AccountingPage = () => {
  const { t } = useTranslation('journal');

  return (
    <section>
      <PageTitle title={t('overview.title')} />
      <PermissionGate
        action={EPermissionAction.View}
        fallback={<AccountingRefusal />}
        module={EAuditModule.Fin13}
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
