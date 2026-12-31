import { ECompanyRole } from '@finny/shared';
import { ITestApp } from './app';

/** The roles a page opened now would read, as a save of UC 4.9 names them (`expectedRoles`). */
export const readRoles = async (
  app: ITestApp,
  userId: string,
  companyId: string,
): Promise<ECompanyRole[]> =>
  (
    await app.prisma.userCompanyRole.findMany({
      where: { userId, companyId },
      select: { role: true },
    })
  ).map(({ role }) => role);

/** Where a role is taken away, made on the roles held now. */
export const removeRoleUrl = async (
  app: ITestApp,
  userId: string,
  companyId: string,
  role: ECompanyRole,
): Promise<string> => {
  const query = new URLSearchParams(
    (await readRoles(app, userId, companyId)).map((held) => ['expectedRoles', held]),
  );
  return `/users/${userId}/company-roles/${companyId}/${role}?${query.toString()}`;
};
