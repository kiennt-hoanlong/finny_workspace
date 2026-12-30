import { EAuditModule, EPermissionAction } from '@finny/shared';

import { PermissionGate } from '@/features/access';
import { usePartnerWriteRefusalTitle } from '@/features/partner';

import { PartnerDetailPage } from './partner-detail-page';

import type { TPartnerAddressCommand } from '@/features/partner';

/** The changes that open over the page of the partner: "Sửa" has a page of its own. */
type TPartnerPageCommand = Exclude<TPartnerAddressCommand, 'save'>;

/** The cell of FIN-03 each needs at the working company (QT-19 d, e). */
const ACTION_BY_COMMAND: Record<TPartnerPageCommand, EPermissionAction> = {
  changeCode: EPermissionAction.Update,
  deactivate: EPermissionAction.Delete,
  delete: EPermissionAction.Delete,
};

interface IPartnerCommandPageProps {
  command: TPartnerPageCommand;
}

/**
 * The addresses of "Đổi mã" (UC 4.10), "Ngừng dùng" and "Xóa" (UC 4.8): the page of the partner with
 * the dialog of that button open, or with the reason why a merged partner has none (3e of both). It
 * opens to a user who holds the cell of the button; anyone else is refused as by "Sửa đối tác".
 */
export const PartnerCommandPage = ({ command }: IPartnerCommandPageProps) => {
  const refusalTitle = usePartnerWriteRefusalTitle();

  return (
    <PermissionGate
      action={ACTION_BY_COMMAND[command]}
      module={EAuditModule.Fin03}
      refusalTitle={refusalTitle}
    >
      {/* Drawn anew for another command: only then would its dialog open by itself. */}
      <PartnerDetailPage key={command} asked={command} />
    </PermissionGate>
  );
};
