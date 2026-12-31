import { Injectable, NotFoundException } from '@nestjs/common';
import { EmployeeStatus, Prisma, UserStatus } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { RESIGNED_USER_WHERE } from './active-user';
import { IUserView, USER_VIEW_SELECT } from './user.view';

/** What other modules need of an account. Administering accounts is `UserAccountsService`. */
@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async findOne(id: string): Promise<IUserView> {
    const user = await this.prisma.user.findUnique({ where: { id }, select: USER_VIEW_SELECT });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  /** Where a notice to this user goes; `null` when there is no such user. */
  async findEmail(id: string): Promise<string | null> {
    const user = await this.prisma.user.findUnique({ where: { id }, select: { email: true } });
    return user?.email ?? null;
  }

  /**
   * What decides whether a notice may still go to this user (FIN-04): locked and since when, and
   * whether they resigned everywhere. `null` when there is no such user.
   */
  async findStanding(
    id: string,
  ): Promise<{ isLocked: boolean; lockedAt: Date | null; hasResigned: boolean } | null> {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: { status: true, lockedAt: true, employees: { select: { status: true } } },
    });
    if (!user) {
      return null;
    }
    return {
      isLocked: user.status === UserStatus.LOCKED,
      lockedAt: user.lockedAt,
      hasResigned:
        user.employees.length > 0 &&
        user.employees.every(({ status }) => status === EmployeeStatus.RESIGNED),
    };
  }

  /** Someone with employee records, every one of them ended (QT-43.4). */
  async hasResigned(id: string): Promise<boolean> {
    return (await this.prisma.user.count({ where: { id, ...RESIGNED_USER_WHERE } })) > 0;
  }

  /**
   * Makes `companyId` the default company and answers the one before. Checks no role: the caller
   * gives one at that company in the same transaction. `tx` must be serializable: this reads, then
   * writes.
   */
  async setDefaultCompany(
    tx: Prisma.TransactionClient,
    id: string,
    companyId: string,
  ): Promise<string | null> {
    const { defaultCompanyId } = await tx.user.findUniqueOrThrow({
      where: { id },
      select: { defaultCompanyId: true },
    });
    if (defaultCompanyId !== companyId) {
      await tx.user.update({ where: { id }, data: { defaultCompanyId: companyId } });
    }
    return defaultCompanyId;
  }
}
