import { ECompanyRole } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { displayCompanyName } from '../../common/rules/company-name';
import { ACTIVE_USER_WHERE } from '../users/active-user';
import { IResignationImpact } from './employee.rules';

/** "Tạm ứng" and its sub-accounts (QT-23.3 a). */
const ADVANCE_ACCOUNT = '141';

/** The record, as `findResignationImpact` reads it. */
interface ILeavingRecord {
  id: string;
  companyId: string;
  userId: string | null;
  company: { name: string; shortName: string | null };
}

/** QT-23.3 a: the turnover of every period of the record on 141 leaves a debit balance. */
const owesAdvance = async (
  tx: Prisma.TransactionClient,
  { id, companyId }: ILeavingRecord,
): Promise<boolean> => {
  const { _sum: sum } = await tx.accountPartyBalance.aggregate({
    where: { companyId, employeeId: id, account: { code: { startsWith: ADVANCE_ACCOUNT } } },
    _sum: { debit: true, credit: true },
  });
  return new Prisma.Decimal(sum.debit ?? 0).greaterThan(sum.credit ?? 0);
};

/**
 * What HR is reminded of (step 2): an advance not settled, and what the company loses with the
 * account of the record, which is nothing without one.
 */
export const findResignationImpact = async (
  tx: Prisma.TransactionClient,
  record: ILeavingRecord,
): Promise<IResignationImpact> => {
  const { companyId, userId, company } = record;
  const hasAdvance = await owesAdvance(tx, record);
  const companyName = displayCompanyName(company);
  if (userId === null) {
    return {
      companyName,
      hasAdvance,
      headedDepartments: [],
      isLastAdministrator: false,
      isLastCeo: false,
    };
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
    hasAdvance,
    headedDepartments: departments.map(({ name }) => name),
    isLastAdministrator: await isLastHolder(ECompanyRole.CompanyAdmin),
    isLastCeo: await isLastHolder(ECompanyRole.Ceo),
  };
};
