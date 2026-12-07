import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, User } from '@prisma/client';
import * as argon2 from 'argon2';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { PrismaService } from '../../database/prisma.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';

export const USER_OMIT = { passwordHash: true, refreshTokenHash: true } as const;
export type TSafeUser = Prisma.UserGetPayload<{ omit: typeof USER_OMIT }>;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateUserDto): Promise<TSafeUser> {
    const email = dto.email.toLowerCase();
    if (await this.prisma.user.findUnique({ where: { email } })) {
      throw new ConflictException('Email already in use');
    }
    return this.prisma.user.create({
      data: {
        email,
        name: dto.name,
        role: dto.role,
        passwordHash: await argon2.hash(dto.password),
        emailVerifiedAt: new Date(),
      },
      omit: USER_OMIT,
    });
  }

  async findAll(query: PaginationQueryDto): Promise<PaginatedResult<TSafeUser>> {
    const [items, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        skip: query.skip,
        take: query.limit,
        orderBy: { createdAt: 'desc' },
        omit: USER_OMIT,
      }),
      this.prisma.user.count(),
    ]);
    return new PaginatedResult(items, total, query);
  }

  async findOne(id: string): Promise<TSafeUser> {
    const user = await this.prisma.user.findUnique({ where: { id }, omit: USER_OMIT });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  findByEmail(email: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { email: email.toLowerCase() } });
  }

  toSafe(user: User): TSafeUser {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      emailVerifiedAt: user.emailVerifiedAt,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }

  findById(id: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { id } });
  }

  async update(id: string, dto: UpdateUserDto): Promise<TSafeUser> {
    await this.findOne(id);
    const { password, ...rest } = dto;
    return this.prisma.user.update({
      where: { id },
      data: { ...rest, ...(password ? { passwordHash: await argon2.hash(password) } : {}) },
      omit: USER_OMIT,
    });
  }

  async remove(id: string): Promise<void> {
    await this.findOne(id);
    await this.prisma.user.delete({ where: { id } });
  }

  async setRefreshToken(id: string, refreshToken: string | null): Promise<void> {
    await this.prisma.user.update({
      where: { id },
      data: { refreshTokenHash: refreshToken ? await argon2.hash(refreshToken) : null },
    });
  }
}
