import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { IUserView, USER_VIEW_SELECT } from './user.view';

/** Reads of an account that other modules need. Administering accounts is `UserAccountsService`. */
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
}
