import { Injectable } from '@nestjs/common';
import { User } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';

/** What it takes to check a login or a refresh. Stays inside the backend. */
export type TUserCredentials = Pick<
  User,
  'id' | 'email' | 'role' | 'passwordHash' | 'refreshTokenHash'
>;

const CREDENTIALS_SELECT = {
  id: true,
  email: true,
  role: true,
  passwordHash: true,
  refreshTokenHash: true,
} as const;

/**
 * The auth module's access to the secrets kept on a user row. Everything else about users goes
 * through `UsersService`, which never returns these columns.
 */
@Injectable()
export class UserCredentialsService {
  constructor(private readonly prisma: PrismaService) {}

  findByEmail(email: string): Promise<TUserCredentials | null> {
    return this.prisma.user.findUnique({ where: { email }, select: CREDENTIALS_SELECT });
  }

  findById(id: string): Promise<TUserCredentials | null> {
    return this.prisma.user.findUnique({ where: { id }, select: CREDENTIALS_SELECT });
  }

  async emailExists(email: string): Promise<boolean> {
    return (await this.prisma.user.count({ where: { email } })) > 0;
  }

  /**
   * The stored hash is what makes a refresh token valid: `null` signs the user out everywhere.
   * `updateMany` so that signing out a user who no longer exists is not an error.
   */
  async setRefreshTokenHash(id: string, refreshTokenHash: string | null): Promise<void> {
    await this.prisma.user.updateMany({ where: { id }, data: { refreshTokenHash } });
  }
}
