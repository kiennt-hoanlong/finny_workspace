import { EApiErrorCode, EUserRole } from '@finny/shared';
import { HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import * as argon2 from 'argon2';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { AppException } from '../../common/exceptions/app.exception';
import { isUniqueViolation } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { IUserView, USER_VIEW_SELECT } from './user.view';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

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
    const current = await this.findOne(id);
    const { password, ...rest } = dto;
    const roleChanges = dto.role !== undefined && dto.role !== current.role;
    if (roleChanges && current.role === EUserRole.Admin) {
      await this.assertAnotherAdminExists(id);
    }
    return this.prisma.user.update({
      where: { id },
      data: {
        ...rest,
        ...(password === undefined ? {} : { passwordHash: await argon2.hash(password) }),
        // A new password or role ends the sessions opened with the old one: no refresh token of
        // theirs is accepted again. An access token already issued lives until it expires.
        ...(password === undefined && !roleChanges ? {} : { refreshTokenHash: null }),
      },
      select: USER_VIEW_SELECT,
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
    const target = await this.findOne(id);
    if (target.role === EUserRole.Admin) {
      await this.assertAnotherAdminExists(id);
    }
    await this.prisma.user.delete({ where: { id } });
  }

  /**
   * Keeps the system from losing its last administrator. Checked before the write and not in
   * one statement with it, so two administrators demoting each other at the same instant can
   * still both pass.
   */
  private async assertAnotherAdminExists(id: string): Promise<void> {
    const others = await this.prisma.user.count({
      where: { role: EUserRole.Admin, id: { not: id } },
    });
    if (others === 0) {
      throw new AppException(
        HttpStatus.CONFLICT,
        EApiErrorCode.LastAdmin,
        'The last administrator cannot be removed or demoted',
      );
    }
  }
}
