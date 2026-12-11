import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { Outlet } from 'react-router';

import { ForbiddenState, PageTitle } from '@/components/common';
import { PermissionGate } from '@/features/access';

/**
 * The pages of the partner directory need View on FIN-03 at the working company (QT-19 a). Without
 * it the address opened shows the refusal of UC 4.1 4b in their place, the page reads nothing, and
 * the server logs the rejected access (FIN-01 NFR 11). A page that needs one more cell checks it
 * on its own. The refusal names the tab after the directory: no page under it renders to name it,
 * and ForbiddenState itself sets no title, since a page that shows it may have set one already.
 */
export const PartnerPagesLayout = () => {
  const { t } = useTranslation('partner');

  return (
    <PermissionGate
      action={EPermissionAction.View}
      module={EAuditModule.Fin03}
      fallback={
        <>
          <PageTitle title={t('list.title')} />
          <ForbiddenState />
        </>
      }
    >
      <Outlet />
    </PermissionGate>
  );
};
