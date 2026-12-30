import { EAuditModule, EPermissionAction } from '@finny/shared';

import { usePermission } from '@/features/access';

/**
 * Whether the user may have the file of an import, or the rows left out of it: "Tạo" or "Ghi sổ"
 * of FIN-13. Anyone else reads the page without them.
 */
export const useCanReadFile = (): boolean => {
  const canCreate = usePermission(EAuditModule.Fin13, EPermissionAction.Create);
  const canPost = usePermission(EAuditModule.Fin13, EPermissionAction.Post);
  return canCreate || canPost;
};
