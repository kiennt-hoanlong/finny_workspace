import { Injectable } from '@nestjs/common';
import { Prisma, User, UserStatus } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';

/** What it takes to check a login. Stays inside the backend. */
export type TUserCredentials = Pick<
  User,
  'id' | 'passwordHash' | 'status' | 'mustChangePassword' | 'tempPasswordUntil' | 'defaultCompanyId'
>;

const CREDENTIALS_SELECT = {
  id: true,
  passwordHash: true,
  status: true,
  mustChangePassword: true,
  tempPasswordUntil: true,
  defaultCompanyId: true,
} as const;

/**
 * The auth module's access to the secret kept on a user row. Everything else about users goes
 * through `UsersService`, which never returns this column.
 */
@Injectable()
export class UserCredentialsService {
  constructor(private readonly prisma: PrismaService) {}

  findByEmail(email: string): Promise<TUserCredentials | null> {
    return this.prisma.user.findUnique({ where: { email }, select: CREDENTIALS_SELECT });
  }

  /**
   * Stamps the login, in the transaction that opens the session, only if the account is still
   * the one whose password was checked. `false`: the password was replaced or the account locked
   * while the check ran, and the login must not go through.
   */
  async confirmSignIn(
    tx: Prisma.TransactionClient,
    { id, passwordHash }: Pick<TUserCredentials, 'id' | 'passwordHash'>,
  ): Promise<boolean> {
    const { count } = await tx.user.updateMany({
      where: { id, passwordHash, status: UserStatus.ACTIVE },
      data: { lastLoginAt: new Date() },
    });
    return count === 1;
  }
}
