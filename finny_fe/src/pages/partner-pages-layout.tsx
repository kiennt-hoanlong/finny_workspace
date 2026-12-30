import { EAuditModule, EPermissionAction } from '@finny/shared';
import { matchPath, Outlet, useLocation } from 'react-router';

import { PermissionGate } from '@/features/access';
import { PARTNERS_PATH, usePartnerWriteRefusalTitle } from '@/features/partner';

/** The addresses under the directory that change it. */
const CHANGE_PATHS = ['new', ':id/edit', ':id/change-code', ':id/deactivate', ':id/delete'];

/**
 * The pages of the partner directory need View on FIN-03 at the working company (QT-19 a). Without
 * it the page reads nothing, the user is led to the home page and told why, and the server logs the
 * rejected access (FIN-01 NFR 11). A page that needs one more cell checks it on its own; whoever
 * holds the administrator role reads the sentence of UC 4.2 1a at the ones that change something,
 * View or not.
 */
export const PartnerPagesLayout = () => {
  const writeRefusalTitle = usePartnerWriteRefusalTitle();
  const { pathname } = useLocation();
  const isFormPage = CHANGE_PATHS.some(
    (path) => matchPath(`${PARTNERS_PATH}/${path}`, pathname) !== null,
  );

  return (
    <PermissionGate
      action={EPermissionAction.View}
      isFormPage={isFormPage || undefined}
      module={EAuditModule.Fin03}
      refusalTitle={isFormPage ? writeRefusalTitle : undefined}
    >
      <Outlet />
    </PermissionGate>
  );
};
