import { EAuditModule, EPermissionAction } from '@finny/shared';
import { Outlet } from 'react-router';

import { ForbiddenState } from '@/components/common';
import { PermissionGate } from '@/features/access';

/**
 * The pages of the partner directory need View on FIN-03 at the working company (QT-19 a). Without
 * it the address opened shows the refusal of UC 4.1 4b in their place, the page reads nothing, and
 * the server logs the rejected access (FIN-01 NFR 11). A page that needs one more cell checks it
 * on its own.
 */
export const PartnerPagesLayout = () => (
  <PermissionGate
    action={EPermissionAction.View}
    fallback={<ForbiddenState />}
    module={EAuditModule.Fin03}
  >
    <Outlet />
  </PermissionGate>
);
