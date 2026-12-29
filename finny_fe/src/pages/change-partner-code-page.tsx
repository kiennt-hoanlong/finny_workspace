import { EAuditModule, EPermissionAction } from '@finny/shared';

import { PermissionGate } from '@/features/access';
import { usePartnerWriteRefusalTitle } from '@/features/partner';

import { PartnerDetailPage } from './partner-detail-page';

/**
 * The address of "Đổi mã" (UC 4.10): the partner page with the send dialog open, or with the reason
 * why a merged partner has none (3e). It opens for a user with Update on FIN-03 at the working
 * company (QT-19 d), like "Sửa đối tác".
 */
export const ChangePartnerCodePage = () => {
  const refusalTitle = usePartnerWriteRefusalTitle();

  return (
    <PermissionGate
      action={EPermissionAction.Update}
      module={EAuditModule.Fin03}
      refusalTitle={refusalTitle}
    >
      <PartnerDetailPage isChangingCode />
    </PermissionGate>
  );
};
