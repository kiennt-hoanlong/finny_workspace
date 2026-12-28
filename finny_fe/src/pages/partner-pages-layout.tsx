import { EAuditModule, EPermissionAction } from '@finny/shared';
import { Outlet, useMatch } from 'react-router';

import { PermissionGate } from '@/features/access';
import { PARTNERS_PATH, usePartnerWriteRefusalTitle } from '@/features/partner';

/**
 * The pages of the partner directory need View on FIN-03 at the working company (QT-19 a). Without
 * it the page reads nothing, the user is led to the home page and told why, and the server logs the
 * rejected access (FIN-01 NFR 11). A page that needs one more cell checks it on its own; whoever
 * holds the administrator role reads the sentence of UC 4.2 1a at the ones that add and edit, View
 * or not.
 */
export const PartnerPagesLayout = () => {
  const writeRefusalTitle = usePartnerWriteRefusalTitle();
  const isAdding = useMatch(`${PARTNERS_PATH}/new`) !== null;
  const isEditing = useMatch(`${PARTNERS_PATH}/:id/edit`) !== null;
  const isFormPage = isAdding || isEditing;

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
