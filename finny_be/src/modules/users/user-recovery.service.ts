import { IHeldRole } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { CompanyRole, Prisma, User } from '@prisma/client';
import { ACTIVE_USER_WHERE, RESIGNED_USER_WHERE } from './active-user';

export interface IRecoveryAccount extends Pick<
  User,
  'id' | 'email' | 'name' | 'status' | 'lockedAt' | 'lockedById' | 'isEmergencyLocked'
> {
  /** The owner has resigned everywhere (FIN-01 QT-43.4). */
  hasResigned: boolean;
  /** Where a last working day is recorded, past or to come (QT-43.7 b). */
  resigningCompanyIds: string[];
  administratorCompanyIds: string[];
  /** Every role held, at every company. */
  roles: IHeldRole[];
}

/**
 * What the administration command reads about accounts (FIN-01 QT-48). Every read goes through the
 * transaction that then writes: the rules it decides rest on several rows.
 */
@Injectable()
export class UserRecoveryService {
  async findAccount(tx: Prisma.TransactionClient, email: string): Promise<IRecoveryAccount | null> {
    const found = await tx.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        name: true,
        status: true,
        lockedAt: true,
        lockedById: true,
        isEmergencyLocked: true,
        companyRoles: {
          select: { companyId: true, role: true },
          orderBy: [{ companyId: 'asc' }, { role: 'asc' }],
        },
        employees: { where: { resignationDate: { not: null } }, select: { companyId: true } },
      },
    });
    if (!found) {
      return null;
    }
    const { companyRoles, employees, ...account } = found;
    const resigned = await tx.user.count({ where: { id: account.id, ...RESIGNED_USER_WHERE } });
    return {
      ...account,
      hasResigned: resigned > 0,
      resigningCompanyIds: employees.map(({ companyId }) => companyId),
      administratorCompanyIds: companyRoles
        .filter(({ role }) => role === CompanyRole.COMPANY_ADMIN)
        .map(({ companyId }) => companyId),
      roles: companyRoles,
    };
  }

  /** Those of `companyIds` where someone else is an active administrator (QT-10 b). */
  async findCompaniesWithOtherAdministrator(
    tx: Prisma.TransactionClient,
    companyIds: string[],
    userId: string,
  ): Promise<string[]> {
    const others = await tx.userCompanyRole.findMany({
      where: {
        companyId: { in: companyIds },
        role: CompanyRole.COMPANY_ADMIN,
        userId: { not: userId },
        user: ACTIVE_USER_WHERE,
      },
      distinct: ['companyId'],
      select: { companyId: true },
    });
    return others.map(({ companyId }) => companyId);
  }
}
