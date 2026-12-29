import { Injectable } from '@nestjs/common';
import { Prisma, User, UserStatus } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { RESIGNED_USER_WHERE } from './active-user';
import { ITemporaryPassword } from './temporary-password.service';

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

type TStoredTemporaryPassword = Pick<ITemporaryPassword, 'passwordHash' | 'validUntil'>;

export interface INewAccount {
  email: string;
  name: string;
  phone: string | null;
}

const NEW_ACCOUNT_SELECT = {
  id: true,
  email: true,
  name: true,
  phone: true,
  mustChangePassword: true,
  tempPasswordUntil: true,
} as const;

export type TCreatedAccount = Pick<User, keyof typeof NEW_ACCOUNT_SELECT>;

const asTemporary = ({ passwordHash, validUntil }: TStoredTemporaryPassword) => ({
  passwordHash,
  mustChangePassword: true,
  tempPasswordUntil: validUntil,
});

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

  /** The same for a sign-in that knows the account by something other than its email (FIN-04). */
  findById(id: string): Promise<TUserCredentials | null> {
    return this.prisma.user.findUnique({ where: { id }, select: CREDENTIALS_SELECT });
  }

  /**
   * An account whose only password is a temporary one (FIN-01 UC 4.4): nobody chooses a password
   * for someone else. The unique index on the email refuses a second account for one address.
   */
  create(
    tx: Prisma.TransactionClient,
    account: INewAccount,
    password: TStoredTemporaryPassword,
  ): Promise<TCreatedAccount> {
    return tx.user.create({
      data: { ...account, ...asTemporary(password) },
      select: NEW_ACCOUNT_SELECT,
    });
  }

  /**
   * Replaces the password by a temporary one, only while nobody has ever signed in with the
   * account and it is not locked. Answers the end the previous temporary password had, for the
   * audit line; `null` when the account no longer qualifies, and then nothing was changed. The
   * row is locked first, so two of these at the same moment each see what the other left. The
   * lock is NO KEY UPDATE: no key column changes, and a stronger lock would collide with the key
   * share locks that foreign-key checks take on this row (an audit line or an ended session
   * naming this user as the one who acted).
   */
  async setFirstTemporaryPassword(
    tx: Prisma.TransactionClient,
    id: string,
    password: TStoredTemporaryPassword,
  ): Promise<{ previousValidUntil: Date | null } | null> {
    const [untouched] = await tx.$queryRaw<{ tempPasswordUntil: Date | null }[]>`
      SELECT "tempPasswordUntil" FROM "users"
      WHERE "id" = ${id} AND "lastLoginAt" IS NULL AND "status" = 'ACTIVE'
      FOR NO KEY UPDATE`;
    if (!untouched) {
      return null;
    }
    await tx.user.update({ where: { id }, data: asTemporary(password) });
    return { previousValidUntil: untouched.tempPasswordUntil };
  }

  /**
   * Replaces the password of an account that is not locked by a temporary one (UC 4.4, reissue).
   * Answers like `setFirstTemporaryPassword`; `null` when the account is locked or gone.
   */
  async issueTemporaryPassword(
    tx: Prisma.TransactionClient,
    id: string,
    password: TStoredTemporaryPassword,
  ): Promise<{ previousValidUntil: Date | null } | null> {
    const [open] = await tx.$queryRaw<{ tempPasswordUntil: Date | null }[]>`
      SELECT "tempPasswordUntil" FROM "users"
      WHERE "id" = ${id} AND "status" = 'ACTIVE'
      FOR NO KEY UPDATE`;
    if (!open) {
      return null;
    }
    await tx.user.update({ where: { id }, data: asTemporary(password) });
    return { previousValidUntil: open.tempPasswordUntil };
  }

  /**
   * Opens a locked account again with a temporary password; the one from before the lock is gone
   * (FIN-01 QT-10 e). One statement, which does not match an account that is not locked, that was
   * locked in an emergency (QT-10a e) or whose owner has resigned everywhere (QT-10 f). `false`:
   * nothing changed.
   */
  async unlock(
    tx: Prisma.TransactionClient,
    id: string,
    password: TStoredTemporaryPassword,
  ): Promise<boolean> {
    return this.open(tx, { id, isEmergencyLocked: false }, password);
  }

  /**
   * The same for the administration command, the only one to open an emergency lock (QT-10a e,
   * QT-48 d).
   */
  async unlockByDocument(
    tx: Prisma.TransactionClient,
    id: string,
    password: TStoredTemporaryPassword,
  ): Promise<boolean> {
    return this.open(tx, { id }, password);
  }

  private async open(
    tx: Prisma.TransactionClient,
    account: { id: string; isEmergencyLocked?: false },
    password: TStoredTemporaryPassword,
  ): Promise<boolean> {
    const { count } = await tx.user.updateMany({
      where: { ...account, status: UserStatus.LOCKED, NOT: RESIGNED_USER_WHERE },
      data: {
        ...asTemporary(password),
        status: UserStatus.ACTIVE,
        lockedAt: null,
        lockedById: null,
        isEmergencyLocked: false,
      },
    });
    return count === 1;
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
   * while the check ran, and the login must not go through. Written as SQL so that `updatedAt`
   * stays: a login is not a change of the account, and an administrator who has its form open
   * must still be able to save it.
   */
  async confirmSignIn(
    tx: Prisma.TransactionClient,
    { id, passwordHash }: Pick<TUserCredentials, 'id' | 'passwordHash'>,
  ): Promise<boolean> {
    const count = await tx.$executeRaw`
      UPDATE "users" SET "lastLoginAt" = timezone('UTC', now())
      WHERE "id" = ${id} AND "passwordHash" = ${passwordHash} AND "status" = 'ACTIVE'`;
    return count === 1;
  }
}
