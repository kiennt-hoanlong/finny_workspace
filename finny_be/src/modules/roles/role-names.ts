import { composeRoleNoticeName, ECompanyRole } from '@finny/shared';
import { Prisma } from '@prisma/client';

/** The display names of the nine roles, as an administrator may have renamed them (QT-24). */
export const findRoleNames = async (
  client: Prisma.TransactionClient,
): Promise<Map<ECompanyRole, string>> => {
  const roles = await client.companyRoleDefinition.findMany({
    select: { code: true, displayName: true },
  });
  return new Map(roles.map(({ code, displayName }) => [code, displayName]));
};

/** How a notice names a list of roles: each with its original name when renamed (QT-24 d). */
export const composeNoticeRoleNames = (
  names: ReadonlyMap<ECompanyRole, string>,
  roles: readonly ECompanyRole[],
): string => roles.map((role) => composeRoleNoticeName(role, names.get(role) ?? role)).join(', ');
