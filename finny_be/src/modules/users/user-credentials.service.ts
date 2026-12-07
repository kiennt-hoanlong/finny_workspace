import { Injectable } from '@nestjs/common';
import { User } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';

/** What it takes to check a login. Stays inside the backend. */
export type TUserCredentials = Pick<User, 'id' | 'email' | 'role' | 'passwordHash'>;

const CREDENTIALS_SELECT = {
  id: true,
  email: true,
  role: true,
  passwordHash: true,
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

  async emailExists(email: string): Promise<boolean> {
    return (await this.prisma.user.count({ where: { email } })) > 0;
  }
}
