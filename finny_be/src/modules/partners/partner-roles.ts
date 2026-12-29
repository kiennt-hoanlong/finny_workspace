import { ECompanyRole } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';

/**
 * "Kế toán" of FIN-03: an accountant or a chief accountant. They decide a merge (QT-19 f), and
 * their "Không phải, thêm đối tác mới" remembers the pair instead of suggesting a merge (QT-22 e,
 * f).
 */
export const ACCOUNTANT_ROLES = [ECompanyRole.Accountant, ECompanyRole.ChiefAccountant];

/** Whether the user holds an accountant's role in the company they work in. */
export const isAccountant = async (
  db: Prisma.TransactionClient,
  user: IAuthUser,
): Promise<boolean> => {
  if (user.activeCompanyId === null) {
    return false;
  }
  const roles = await db.userCompanyRole.count({
    where: { userId: user.id, companyId: user.activeCompanyId, role: { in: ACCOUNTANT_ROLES } },
  });
  return roles > 0;
};
