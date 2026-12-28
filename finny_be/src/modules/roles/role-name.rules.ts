import { EApiErrorCode, ECompanyRole, MENU_ITEM_NAMES, ROLE_ORIGINAL_NAMES } from '@finny/shared';

export interface IRoleNameRefusal {
  code: EApiErrorCode;
  mentions: string[];
}

export interface IRoleNameCheck {
  role: ECompanyRole;
  /** The name the role has now; `null` when it is not known. */
  current: string | null;
  name: string;
  /** The other eight roles. */
  others: readonly { role: ECompanyRole; name: string }[];
}

/** Compared as people read them: case and surrounding spaces do not count (S1b). */
const normalise = (name: string): string => name.trim().toLocaleLowerCase('vi');

/**
 * Why a new display name cannot be used, if it cannot (FIN-01 UC 4.11, S1b): it is the name of
 * another role, or of a menu item. Only a name that changes is checked (mục 6 dòng 8), and a role
 * may always go back to its own original name, "Kế toán" though the menu has it too.
 */
export const checkRoleName = ({
  role,
  current,
  name,
  others,
}: IRoleNameCheck): IRoleNameRefusal | null => {
  if (name === current) {
    return null;
  }
  const wanted = normalise(name);
  const holder = others.find((other) => normalise(other.name) === wanted);
  if (holder) {
    return { code: EApiErrorCode.RoleNameTaken, mentions: [holder.name] };
  }
  if (wanted === normalise(ROLE_ORIGINAL_NAMES[role])) {
    return null;
  }
  const menu = MENU_ITEM_NAMES.find((item) => normalise(item) === wanted);
  return menu ? { code: EApiErrorCode.RoleNameIsMenuName, mentions: [menu] } : null;
};
