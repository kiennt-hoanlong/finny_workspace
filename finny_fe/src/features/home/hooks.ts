import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { HOME_TILES_BY_ROLE } from '@/constants';
import { useSessionQuery } from '@/features/auth';
import { myProfileOptions } from '@/features/profile';

import { getRoleHomeTiles } from './tiles';

import type { ECompanyRole } from '@finny/shared';

import type { IHomeTile } from '@/constants';

/**
 * The roles the user holds at the working company. The session lists permissions only, so they are
 * read from the user's own profile, which has those of every company: after a change of the
 * working company the roles of the one left never show.
 */
export const useWorkingRoles = () => {
  const { data: user } = useSessionQuery();
  const companyId = user?.activeCompany?.id;
  return useQuery({
    ...myProfileOptions,
    enabled: Boolean(user),
    select: ({ roles }) =>
      roles.filter((held) => held.companyId === companyId).map(({ role }) => role),
  });
};

/** The tiles `roles` give the user at the working company, in the language on screen. */
export const useRoleHomeTiles = (roles: readonly ECompanyRole[]): IHomeTile[] => {
  const { t } = useTranslation('common');
  const permissions = useSessionQuery().data?.permissions ?? [];
  return getRoleHomeTiles(HOME_TILES_BY_ROLE, roles, permissions).map(
    ({ id, titleKey, descriptionKey, path }) => ({
      id,
      title: t(titleKey),
      description: descriptionKey === undefined ? undefined : t(descriptionKey),
      to: path,
    }),
  );
};
