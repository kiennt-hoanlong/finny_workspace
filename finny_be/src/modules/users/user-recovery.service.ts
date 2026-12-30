import { ECompanyRole } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma, User, UserStatus } from '@prisma/client';
import { ACTIVE_USER_WHERE, RESIGNED_USER_WHERE } from './active-user';

export interface IRecoveryAccount extends Pick<
  User,
  'id' | 'email' | 'name' | 'status' | 'lockedAt' | 'lockedById' | 'isEmergencyLocked'
> {
  /** The owner has resigned everywhere (FIN-01 QT-43.4). */
  hasResigned: boolean;
  /** Where a last working day is recorded, past or to come (QT-43.7 b). */
  resigningCompanyIds: string[];
  /** Every role held, at every company. */
  roles: { companyId: string; role: ECompanyRole }[];
}

/** Someone the command locks: an administrator who resigned while the account stayed open. */
export interface IFormerAdministrator {
  id: string;
  email: string;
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
      roles: companyRoles,
    };
  }

  /** Those of `companyIds` where someone active other than `userId` holds the role (QT-10 b). */
  async findCompaniesWithOtherHolder(
    tx: Prisma.TransactionClient,
    role: ECompanyRole,
    companyIds: string[],
    userId: string | null,
  ): Promise<string[]> {
    const others = await tx.userCompanyRole.findMany({
      where: {
        companyId: { in: companyIds },
        role,
        ...(userId === null ? {} : { userId: { not: userId } }),
        user: ACTIVE_USER_WHERE,
      },
      distinct: ['companyId'],
      select: { companyId: true },
    });
    return others.map(({ companyId }) => companyId);
  }

  /**
   * Locks the open accounts of administrators of `companyIds` who have resigned everywhere (Bảng
   * 3.4 step 4), and answers whom. As the 00:00 job does: the system locks, nobody by name.
   */
  async lockResignedAdministrators(
    tx: Prisma.TransactionClient,
    companyIds: string[],
    lockedAt: Date,
  ): Promise<IFormerAdministrator[]> {
    return tx.user.updateManyAndReturn({
      where: {
        status: UserStatus.ACTIVE,
        companyRoles: {
          some: { companyId: { in: companyIds }, role: ECompanyRole.CompanyAdmin },
        },
        ...RESIGNED_USER_WHERE,
      },
      data: { status: UserStatus.LOCKED, lockedAt, lockedById: null, isEmergencyLocked: false },
      select: { id: true, email: true },
    });
  }
}
