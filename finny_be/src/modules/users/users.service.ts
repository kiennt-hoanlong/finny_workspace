import { EApiErrorCode, EUserRole } from '@finny/shared';
import { HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import * as argon2 from 'argon2';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { AppException } from '../../common/exceptions/app.exception';
import { isUniqueViolation } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import { SessionsService } from '../sessions/sessions.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { IUserView, USER_VIEW_SELECT } from './user.view';

/**
 * Keeps the system from losing its last administrator. It reads the other administrators and the
 * caller then writes, so it only holds inside `prisma.serializable`: there, of two administrators
 * demoting each other at the same instant, one is refused.
 */
const assertAnotherAdminExists = async (
  tx: Prisma.TransactionClient,
  id: string,
): Promise<void> => {
  const others = await tx.user.count({ where: { role: EUserRole.Admin, id: { not: id } } });
  if (others === 0) {
    throw new AppException(
      HttpStatus.CONFLICT,
      EApiErrorCode.LastAdmin,
      'The last administrator cannot be removed or demoted',
    );
  }
};

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sessions: SessionsService,
  ) {}

  async create(dto: CreateUserDto): Promise<IUserView> {
    try {
      return await this.prisma.user.create({
        data: {
          email: dto.email,
          name: dto.name,
          role: dto.role,
          passwordHash: await argon2.hash(dto.password),
          emailVerifiedAt: new Date(),
        },
        select: USER_VIEW_SELECT,
      });
    } catch (error) {
      // The unique index decides, so two requests for one address cannot both succeed.
      if (isUniqueViolation(error)) {
        throw new AppException(
          HttpStatus.CONFLICT,
          EApiErrorCode.EmailTaken,
          'Email already in use',
        );
      }
      throw error;
    }
  }

  async findAll(query: PaginationQueryDto): Promise<PaginatedResult<IUserView>> {
    const [items, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        skip: query.skip,
        take: query.limit,
        // `id` breaks ties, so rows created in the same instant keep one order across pages.
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: USER_VIEW_SELECT,
      }),
      this.prisma.user.count(),
    ]);
    return new PaginatedResult(items, total, query);
  }

  async findOne(id: string): Promise<IUserView> {
    const user = await this.prisma.user.findUnique({ where: { id }, select: USER_VIEW_SELECT });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  async update(id: string, dto: UpdateUserDto): Promise<IUserView> {
    const { password, ...rest } = dto;
    // Hashed before the transaction: it is slow, and the transaction may run more than once.
    const passwordHash = password === undefined ? undefined : await argon2.hash(password);
    return this.prisma.serializable(async (tx) => {
      const current = await tx.user.findUnique({ where: { id }, select: { role: true } });
      if (!current) {
        throw new NotFoundException('User not found');
      }
      const roleChanges = dto.role !== undefined && dto.role !== current.role;
      if (roleChanges && current.role === EUserRole.Admin) {
        await assertAnotherAdminExists(tx, id);
      }
      // A new password or role ends the sessions opened with the old one, in the same transaction:
      // their access tokens are refused from the next request on.
      if (passwordHash !== undefined || roleChanges) {
        await this.sessions.endAllOf(id, tx);
      }
      return tx.user.update({
        where: { id },
        data: { ...rest, ...(passwordHash === undefined ? {} : { passwordHash }) },
        select: USER_VIEW_SELECT,
      });
    });
  }

  async remove(id: string, actorId: string): Promise<void> {
    if (id === actorId) {
      throw new AppException(
        HttpStatus.CONFLICT,
        EApiErrorCode.CannotDeleteSelf,
        'You cannot delete your own account',
      );
    }
    await this.prisma.serializable(async (tx) => {
      const target = await tx.user.findUnique({ where: { id }, select: { role: true } });
      if (!target) {
        throw new NotFoundException('User not found');
      }
      if (target.role === EUserRole.Admin) {
        await assertAnotherAdminExists(tx, id);
      }
      // The user's sessions go with the row (ON DELETE CASCADE).
      await tx.user.delete({ where: { id } });
    });
  }
}
