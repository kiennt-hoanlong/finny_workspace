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
   * Replaces the password by a temporary one, only while nobody has ever signed in with the
   * account and it is not locked. Answers the end the previous temporary password had, for the
   * audit line; `null` when the account no longer qualifies, and then nothing was changed. The
   * row is locked first, so two of these at the same moment each see what the other left.
   */
  async setFirstTemporaryPassword(
    tx: Prisma.TransactionClient,
    id: string,
    { passwordHash, validUntil }: { passwordHash: string; validUntil: Date },
  ): Promise<{ previousValidUntil: Date | null } | null> {
    const [untouched] = await tx.$queryRaw<{ tempPasswordUntil: Date | null }[]>`
      SELECT "tempPasswordUntil" FROM "users"
      WHERE "id" = ${id} AND "lastLoginAt" IS NULL AND "status" = 'ACTIVE'
      FOR UPDATE`;
    if (!untouched) {
      return null;
    }
    await tx.user.update({
      where: { id },
      data: { passwordHash, mustChangePassword: true, tempPasswordUntil: validUntil },
    });
    return { previousValidUntil: untouched.tempPasswordUntil };
  }

  /**
   * Sets the password the owner chose, only while the stored one is still the one that was
   * checked. `false`: it was replaced meanwhile, and nothing changed.
   */
  async replacePassword(
    tx: Prisma.TransactionClient,
    { id, passwordHash }: Pick<TUserCredentials, 'id' | 'passwordHash'>,
    newPasswordHash: string,
  ): Promise<boolean> {
    const { count } = await tx.user.updateMany({
      where: { id, passwordHash },
      data: { passwordHash: newPasswordHash, mustChangePassword: false, tempPasswordUntil: null },
    });
    return count === 1;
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
