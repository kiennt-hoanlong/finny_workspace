import { ECompanyRole, ROLE_ORIGINAL_NAMES } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import type { TFunction } from 'i18next';

/**
 * The name of a role as the screens show it. The nine roles come with Vietnamese names, said in the
 * language of the app; one an administrator gave a role instead (FIN-01 QT-24 c) is kept as typed.
 */
export const formatRoleName = (role: ECompanyRole, name: string, t: TFunction<'common'>): string =>
  name === ROLE_ORIGINAL_NAMES[role] ? t(`companyRole.${role}`) : name;

const findByOriginalName = (name: string): ECompanyRole | undefined =>
  Object.values(ECompanyRole).find((role) => ROLE_ORIGINAL_NAMES[role] === name);

/** A renamed role followed by its original name, as `composeRoleNoticeName` writes it. */
const RENAMED_ROLE = /^(.+) \((.+)\)$/;

/**
 * As `formatRoleName`, for a name the API sends without its role: in the history of a user, in what
 * a refusal quotes. Of "Kế toán viên (Kế toán)" only the original name in the brackets changes.
 */
export const formatRoleText = (text: string, t: TFunction<'common'>): string => {
  const role = findByOriginalName(text);
  if (role) return t(`companyRole.${role}`);
  const [, name, original = ''] = RENAMED_ROLE.exec(text) ?? [];
  const renamed = findByOriginalName(original);
  return renamed ? `${name} (${t(`companyRole.${renamed}`)})` : text;
};

export interface IRoleNames {
  /** `formatRoleName` in the language of the app. */
  nameOf: (role: ECompanyRole, name: string) => string;
  /** `formatRoleText` in the language of the app. */
  inText: (text: string) => string;
}

export const useRoleNames = (): IRoleNames => {
  const { t } = useTranslation('common');
  return {
    nameOf: (role, name) => formatRoleName(role, name, t),
    inText: (text) => formatRoleText(text, t),
  };
};
