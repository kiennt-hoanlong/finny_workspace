import { EApiErrorCode, ECompanyRole, MENU_ITEM_NAMES } from '@finny/shared';

export interface IRoleNameRefusal {
  code: EApiErrorCode;
  mentions: string[];
}

/** Compared as people read them: case and surrounding spaces do not count (S1b). */
const normalise = (name: string): string => name.trim().toLocaleLowerCase('vi');

/**
 * Why a new display name cannot be used, if it cannot (FIN-01 UC 4.11, S1b): it is the name of
 * another role, or of a menu item. `others` are the other eight roles.
 */
export const checkRoleName = (
  name: string,
  others: readonly { role: ECompanyRole; name: string }[],
): IRoleNameRefusal | null => {
  const wanted = normalise(name);
  const role = others.find((other) => normalise(other.name) === wanted);
  if (role) {
    return { code: EApiErrorCode.RoleNameTaken, mentions: [role.name] };
  }
  const menu = MENU_ITEM_NAMES.find((item) => normalise(item) === wanted);
  return menu ? { code: EApiErrorCode.RoleNameIsMenuName, mentions: [menu] } : null;
};
