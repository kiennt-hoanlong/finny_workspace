import { ECompanyRole, TPayrollApproverRole } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { ACTIVE_USER_WHERE } from '../../users/active-user';

/**
 * QT-44.4: the users for whom a record is their own: the account linked to it, and the accounts
 * linked to records of other companies with the same citizen id. An empty citizen id matches none.
 */
export const findOwnerIds = async (
  tx: Prisma.TransactionClient,
  record: { userId: string | null; citizenIdHash: string | null },
): Promise<string[]> => {
  const sameCitizen = record.citizenIdHash
    ? await tx.employee.findMany({
        where: { citizenIdHash: record.citizenIdHash, userId: { not: null } },
        select: { userId: true },
      })
    : [];
  const ids = new Set<string>(record.userId ? [record.userId] : []);
  sameCitizen.forEach(({ userId }) => {
    if (userId) {
      ids.add(userId);
    }
  });
  return [...ids];
};

/** Active users holding each approving role, by company (QT-10 b, QT-44.5 c). */
export const findApproverHolders = async (
  tx: Prisma.TransactionClient,
  where: Prisma.UserCompanyRoleWhereInput = {},
): Promise<Record<TPayrollApproverRole, Record<string, string[]>>> => {
  const holdings = await tx.userCompanyRole.findMany({
    where: {
      ...where,
      role: { in: [ECompanyRole.ChiefAccountant, ECompanyRole.Ceo] },
      user: ACTIVE_USER_WHERE,
    },
    select: { userId: true, companyId: true, role: true },
  });
  const holders: Record<TPayrollApproverRole, Record<string, string[]>> = {
    [ECompanyRole.ChiefAccountant]: {},
    [ECompanyRole.Ceo]: {},
  };
  holdings.forEach(({ userId, companyId, role }) => {
    const byCompany = holders[role as TPayrollApproverRole];
    byCompany[companyId] = [...(byCompany[companyId] ?? []), userId];
  });
  return holders;
};
