import { EApiErrorCode, EUserRole } from '@finny/shared';
import { HttpStatus, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import * as argon2 from 'argon2';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { AppException } from '../../common/exceptions/app.exception';
import { PrismaService } from '../../database/prisma.service';
import { IUserView, USER_VIEW_SELECT } from './user.view';
import { UsersService } from './users.service';

jest.mock('argon2', () => ({ hash: jest.fn() }));

const hash = argon2.hash as jest.MockedFunction<typeof argon2.hash>;

const user: IUserView = {
  id: 'user-1',
  email: 'ada@example.com',
  name: 'Ada',
  role: EUserRole.User,
  emailVerifiedAt: null,
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  updatedAt: new Date('2026-01-02T00:00:00.000Z'),
};
const admin: IUserView = {
  ...user,
  id: 'admin-1',
  email: 'root@example.com',
  role: EUserRole.Admin,
};

const prismaError = (code: string): Prisma.PrismaClientKnownRequestError =>
  new Prisma.PrismaClientKnownRequestError('Raw database message', {
    code,
    clientVersion: Prisma.prismaVersion.client,
  });

/** The business rule a call was refused with, or undefined if it failed any other way. */
const refusalOf = async (
  action: Promise<unknown>,
): Promise<{ code: EApiErrorCode; status: number } | undefined> => {
  const error: unknown = await action.then(
    () => undefined,
    (caught: unknown) => caught,
  );
  return error instanceof AppException
    ? { code: error.code, status: error.getStatus() }
    : undefined;
};

describe('UsersService', () => {
  const prisma = {
    user: {
      create: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      count: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    $transaction: jest.fn(),
  };
  const service = new UsersService(prisma as unknown as PrismaService);

  beforeEach(() => {
    jest.resetAllMocks();
    hash.mockResolvedValue('hashed');
    prisma.$transaction.mockImplementation((queries: Promise<unknown>[]) => Promise.all(queries));
    // Unless a test says otherwise, the id it asks for belongs to a normal user.
    prisma.user.findUnique.mockResolvedValue(user);
  });

  describe('what leaves the service', () => {
    const queries: [string, () => Promise<unknown>, jest.Mock][] = [
      [
        'create',
        () => service.create({ email: user.email, password: 'Passw0rd', name: user.name }),
        prisma.user.create,
      ],
      ['findAll', () => service.findAll(new PaginationQueryDto()), prisma.user.findMany],
      ['findOne', () => service.findOne(user.id), prisma.user.findUnique],
      ['update', () => service.update(user.id, { name: 'Grace' }), prisma.user.update],
    ];

    it.each(queries)('%s selects exactly the view columns', async (_name, call, query) => {
      await call();

      expect(query).toHaveBeenCalledWith(expect.objectContaining({ select: USER_VIEW_SELECT }));
    });

    it('the view columns hold no secret, so no response can carry a hash', () => {
      expect(USER_VIEW_SELECT).not.toHaveProperty('passwordHash');
      expect(USER_VIEW_SELECT).not.toHaveProperty('refreshTokenHash');
    });
  });

  describe('create', () => {
    const input = {
      email: 'ada@example.com',
      password: 'Passw0rd',
      name: 'Ada',
      role: EUserRole.User,
    };

    it('stores a hash of the password and never the password itself', async () => {
      prisma.user.create.mockResolvedValue(user);

      await expect(service.create(input)).resolves.toBe(user);

      expect(hash).toHaveBeenCalledWith(input.password);
      expect(prisma.user.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: {
            email: input.email,
            name: input.name,
            role: input.role,
            passwordHash: 'hashed',
            emailVerifiedAt: expect.any(Date) as unknown,
          },
        }),
      );
      expect(JSON.stringify(prisma.user.create.mock.calls)).not.toContain(input.password);
    });

    it('answers EMAIL_TAKEN (409) when the unique index refuses the address', async () => {
      prisma.user.create.mockRejectedValue(prismaError('P2002'));

      await expect(refusalOf(service.create(input))).resolves.toEqual({
        code: EApiErrorCode.EmailTaken,
        status: HttpStatus.CONFLICT,
      });
    });

    it.each([
      ['another database error', prismaError('P2003')],
      ['an unexpected failure', new Error('connection lost')],
    ])('lets %s through unchanged', async (_case, failure) => {
      prisma.user.create.mockRejectedValue(failure);

      await expect(service.create(input)).rejects.toBe(failure);
    });
  });

  describe('findAll', () => {
    const pageOf = (page: number, limit: number): PaginationQueryDto =>
      Object.assign(new PaginationQueryDto(), { page, limit });

    beforeEach(() => {
      prisma.user.findMany.mockResolvedValue([user]);
      prisma.user.count.mockResolvedValue(21);
    });

    it('reads the asked page newest first, with the id breaking ties so pages cannot overlap', async () => {
      await service.findAll(pageOf(3, 10));

      expect(prisma.user.findMany).toHaveBeenCalledWith({
        skip: 20,
        take: 10,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: USER_VIEW_SELECT,
      });
    });

    it('returns the page with the total of all users, not of the page', async () => {
      const result = await service.findAll(pageOf(3, 10));

      expect(result.items).toEqual([user]);
      expect(result.meta).toEqual({ page: 3, limit: 10, total: 21, totalPages: 3 });
      expect(prisma.user.count).toHaveBeenCalledWith();
    });
  });

  it('findOne answers NotFound for an id that has no user', async () => {
    prisma.user.findUnique.mockResolvedValue(null);

    await expect(service.findOne('missing')).rejects.toBeInstanceOf(NotFoundException);
  });

  describe('update', () => {
    it('stores a new password as a hash and signs the user out', async () => {
      await service.update(user.id, { password: 'N3wPassword' });

      expect(hash).toHaveBeenCalledWith('N3wPassword');
      // Clearing the stored hash voids every refresh token issued under the old password.
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: user.id },
        data: { passwordHash: 'hashed', refreshTokenHash: null },
        select: USER_VIEW_SELECT,
      });
    });

    it('signs the user out on a role change, so a refresh cannot keep the old role alive', async () => {
      await service.update(user.id, { role: EUserRole.Admin });

      expect(prisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: { role: EUserRole.Admin, refreshTokenHash: null } }),
      );
    });

    it('keeps the session when only the name changes', async () => {
      await service.update(user.id, { name: 'Grace' });

      expect(prisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: { name: 'Grace' } }),
      );
    });

    it('treats the role the user already has as no change: no sign-out, and the last admin is not refused', async () => {
      prisma.user.findUnique.mockResolvedValue(admin);
      prisma.user.count.mockResolvedValue(0);

      await service.update(admin.id, { role: EUserRole.Admin, name: 'Root' });

      expect(prisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: { role: EUserRole.Admin, name: 'Root' } }),
      );
    });

    it('refuses to demote the last admin and writes nothing', async () => {
      prisma.user.findUnique.mockResolvedValue(admin);
      prisma.user.count.mockResolvedValue(0);

      await expect(refusalOf(service.update(admin.id, { role: EUserRole.User }))).resolves.toEqual({
        code: EApiErrorCode.LastAdmin,
        status: HttpStatus.CONFLICT,
      });
      // The admin being demoted does not count as one of those who remain.
      expect(prisma.user.count).toHaveBeenCalledWith({
        where: { role: EUserRole.Admin, id: { not: admin.id } },
      });
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('demotes an admin while another admin remains', async () => {
      prisma.user.findUnique.mockResolvedValue(admin);
      prisma.user.count.mockResolvedValue(1);

      await service.update(admin.id, { role: EUserRole.User });

      expect(prisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: { role: EUserRole.User, refreshTokenHash: null } }),
      );
    });
  });

  describe('remove', () => {
    it('refuses to delete your own account before it runs any query', async () => {
      await expect(refusalOf(service.remove(admin.id, admin.id))).resolves.toEqual({
        code: EApiErrorCode.CannotDeleteSelf,
        status: HttpStatus.CONFLICT,
      });
      for (const query of Object.values(prisma.user)) {
        expect(query).not.toHaveBeenCalled();
      }
    });

    it('refuses to delete the last admin', async () => {
      prisma.user.findUnique.mockResolvedValue(admin);
      prisma.user.count.mockResolvedValue(0);

      await expect(refusalOf(service.remove(admin.id, 'someone-else'))).resolves.toEqual({
        code: EApiErrorCode.LastAdmin,
        status: HttpStatus.CONFLICT,
      });
      expect(prisma.user.delete).not.toHaveBeenCalled();
    });

    it('deletes an admin while another admin remains', async () => {
      prisma.user.findUnique.mockResolvedValue(admin);
      prisma.user.count.mockResolvedValue(1);

      await service.remove(admin.id, 'another-admin');

      expect(prisma.user.delete).toHaveBeenCalledWith({ where: { id: admin.id } });
    });

    it('deletes a normal user', async () => {
      await service.remove(user.id, admin.id);

      expect(prisma.user.delete).toHaveBeenCalledWith({ where: { id: user.id } });
    });

    it('answers NotFound for an unknown id and deletes nothing', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(service.remove('missing', admin.id)).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.user.delete).not.toHaveBeenCalled();
    });
  });
});
