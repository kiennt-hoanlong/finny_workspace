import { ECompanyRole } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { displayCompanyName } from '../../common/rules/company-name';
import { ACTIVE_USER_WHERE } from '../users/active-user';
import { IResignationImpact } from './employee.rules';

/** The record, as `findResignationImpact` reads it. */
interface ILeavingRecord {
  companyId: string;
  userId: string | null;
  company: { name: string; shortName: string | null };
}

/** What the company of the record loses with the person (step 2): nothing without an account. */
export const findResignationImpact = async (
  tx: Prisma.TransactionClient,
  { companyId, userId, company }: ILeavingRecord,
): Promise<IResignationImpact> => {
  const companyName = displayCompanyName(company);
  if (userId === null) {
    return { companyName, headedDepartments: [], isLastAdministrator: false, isLastCeo: false };
  }
  const isLastHolder = async (role: ECompanyRole): Promise<boolean> => {
    const held = await tx.userCompanyRole.count({ where: { userId, companyId, role } });
    if (held === 0) {
      return false;
    }
    const others = await tx.userCompanyRole.count({
      where: { companyId, role, userId: { not: userId }, user: ACTIVE_USER_WHERE },
    });
    return others === 0;
  };
  const departments = await tx.department.findMany({
    where: { companyId, headUserId: userId },
    orderBy: { code: 'asc' },
    select: { name: true },
  });
  return {
    companyName,
    headedDepartments: departments.map(({ name }) => name),
    isLastAdministrator: await isLastHolder(ECompanyRole.CompanyAdmin),
    isLastCeo: await isLastHolder(ECompanyRole.Ceo),
  };
};
