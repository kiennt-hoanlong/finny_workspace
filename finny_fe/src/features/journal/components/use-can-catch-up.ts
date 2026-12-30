import { EAuditModule, EPermissionAction } from '@finny/shared';

import { usePermission } from '@/features/access';

const { Fin13 } = EAuditModule;

/**
 * Whether the tiles of the work before the cut-over ("Lương nhập bù", "Bút toán nhập bù") are for the
 * user: "Tạo", "Ghi sổ" or "Sửa, hủy bút toán đã ghi sổ" of FIN-13 (UC 4.7 bước 12).
 */
export const useCanCatchUp = (): boolean => {
  const canCreate = usePermission(Fin13, EPermissionAction.Create);
  const canPost = usePermission(Fin13, EPermissionAction.Post);
  const canAmend = usePermission(Fin13, EPermissionAction.AmendPosted);
  return canCreate || canPost || canAmend;
};
