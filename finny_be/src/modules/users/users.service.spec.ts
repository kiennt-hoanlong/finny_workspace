import { EApiErrorCode, EUserRole } from '@finny/shared';
import { HttpStatus, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import * as argon2 from 'argon2';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { AppException } from '../../common/exceptions/app.exception';
import { PrismaService } from '../../database/prisma.service';
import { SessionsService } from '../sessions/sessions.service';
import { IUserView, USER_VIEW_SELECT } from './user.view';
import { UsersService } from './users.service';

jest.mock('argon2', () => ({ hash: jest.fn() }));

const hash = argon2.hash as jest.MockedFunction<typeof argon2.hash>;

type TWork = (tx: Prisma.TransactionClient) => Promise<unknown>;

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

const lastAdmin = { code: EApiErrorCode.LastAdmin, status: HttpStatus.CONFLICT };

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
    serializable: jest.fn<Promise<unknown>, [TWork]>(),
  };
  /** The client of the serializable transaction: the only one a check-then-write may use. */
  const tx = {
    user: { findUnique: jest.fn(), count: jest.fn(), update: jest.fn(), delete: jest.fn() },
  };
  const txClient = tx as unknown as Prisma.TransactionClient;
  const sessions = { endAllOf: jest.fn<Promise<void>, [string, Prisma.TransactionClient?]>() };
  const service = new UsersService(
    prisma as unknown as PrismaService,
    sessions as unknown as SessionsService,
  );

  /** The row the transaction finds for the id it is asked about. */
  const targetIs = (target: IUserView | null): void => {
    tx.user.findUnique.mockResolvedValue(target && { role: target.role });
  };
  const otherAdmins = (count: number): void => {
    tx.user.count.mockResolvedValue(count);
  };
  const expectNoWrite = (): void => {
    expect(tx.user.update).not.toHaveBeenCalled();
    expect(tx.user.delete).not.toHaveBeenCalled();
    expect(sessions.endAllOf).not.toHaveBeenCalled();
  };
  /** A check-then-write is only safe on the transaction client; the plain one must stay idle. */
  const expectOnlyTheTransactionWasUsed = (): void => {
    expect(prisma.serializable).toHaveBeenCalledTimes(1);
    for (const query of Object.values(prisma.user)) {
      expect(query).not.toHaveBeenCalled();
    }
  };

  beforeEach(() => {
    jest.resetAllMocks();
    hash.mockResolvedValue('hashed');
    prisma.$transaction.mockImplementation((queries: Promise<unknown>[]) => Promise.all(queries));
    prisma.serializable.mockImplementation((work) => work(txClient));
    prisma.user.findUnique.mockResolvedValue(user);
    // Unless a test says otherwise, the id it asks for belongs to a normal user.
    targetIs(user);
    tx.user.update.mockResolvedValue(user);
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
      ['update', () => service.update(user.id, { name: 'Grace' }), tx.user.update],
    ];

    it.each(queries)('%s selects exactly the view columns', async (_name, call, query) => {
      await call();

      expect(query).toHaveBeenCalledWith(expect.objectContaining({ select: USER_VIEW_SELECT }));
    });

    it('the view columns hold no secret, so no response can carry a hash', () => {
      expect(USER_VIEW_SELECT).not.toHaveProperty('passwordHash');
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
    /** The sessions the update ended: whose they were and on which client. */
    const endedSessions = (): [string, Prisma.TransactionClient?][] => sessions.endAllOf.mock.calls;

    it('stores a new password as a hash and ends the sessions of the user in the same transaction', async () => {
      await expect(service.update(user.id, { password: 'N3wPassword' })).resolves.toBe(user);

      expect(hash).toHaveBeenCalledWith('N3wPassword');
      expect(tx.user.update).toHaveBeenCalledWith({
        where: { id: user.id },
        data: { passwordHash: 'hashed' },
        select: USER_VIEW_SELECT,
      });
      // On the client of the transaction, the new password and the sign-out happen together or
      // not at all. On any other client a failed update would still have signed the user out.
      expect(endedSessions()).toHaveLength(1);
      expect(endedSessions()[0]?.[0]).toBe(user.id);
      expect(endedSessions()[0]?.[1]).toBe(txClient);
      expect(JSON.stringify(tx.user.update.mock.calls)).not.toContain('N3wPassword');
      expectOnlyTheTransactionWasUsed();
    });

    it('ends the sessions on a role change in the same transaction, so no token keeps the old role alive', async () => {
      await service.update(user.id, { role: EUserRole.Admin });

      expect(tx.user.update).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: user.id }, data: { role: EUserRole.Admin } }),
      );
      expect(endedSessions()).toHaveLength(1);
      expect(endedSessions()[0]?.[0]).toBe(user.id);
      expect(endedSessions()[0]?.[1]).toBe(txClient);
      expectOnlyTheTransactionWasUsed();
    });

    it('keeps the sessions when only the name changes', async () => {
      await service.update(user.id, { name: 'Grace' });

      expect(tx.user.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: { name: 'Grace' } }),
      );
      expect(sessions.endAllOf).not.toHaveBeenCalled();
      expect(hash).not.toHaveBeenCalled();
    });

    it('treats the role the user already has as no change: the sessions stay, and the last admin is not refused', async () => {
      targetIs(admin);
      otherAdmins(0);

      await service.update(admin.id, { role: EUserRole.Admin, name: 'Root' });

      expect(tx.user.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: { role: EUserRole.Admin, name: 'Root' } }),
      );
      expect(sessions.endAllOf).not.toHaveBeenCalled();
    });

    it('refuses to demote the last admin before it writes anything', async () => {
      targetIs(admin);
      otherAdmins(0);

      await expect(
        refusalOf(service.update(admin.id, { role: EUserRole.User, password: 'N3wPassword' })),
      ).resolves.toEqual(lastAdmin);

      // The admin being demoted does not count as one of those who remain.
      expect(tx.user.count).toHaveBeenCalledWith({
        where: { role: EUserRole.Admin, id: { not: admin.id } },
      });
      expectNoWrite();
      expectOnlyTheTransactionWasUsed();
    });

    it('demotes an admin while another admin remains, and ends the sessions opened as admin', async () => {
      targetIs(admin);
      otherAdmins(1);

      await service.update(admin.id, { role: EUserRole.User });

      expect(tx.user.update).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: admin.id }, data: { role: EUserRole.User } }),
      );
      expect(endedSessions()).toHaveLength(1);
      expect(endedSessions()[0]?.[0]).toBe(admin.id);
      expect(endedSessions()[0]?.[1]).toBe(txClient);
    });

    it('answers NotFound for an id that has no user and writes nothing', async () => {
      targetIs(null);

      await expect(
        service.update('missing', {
          name: 'Grace',
          password: 'N3wPassword',
          role: EUserRole.Admin,
        }),
      ).rejects.toBeInstanceOf(NotFoundException);

      expect(tx.user.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 'missing' } }),
      );
      expectNoWrite();
    });

    it('hashes the password once, before the transaction, however often the database makes it run again', async () => {
      const hashedBeforeTheTransaction: boolean[] = [];
      prisma.serializable.mockImplementation(async (work) => {
        hashedBeforeTheTransaction.push(hash.mock.calls.length === 1);
        // What the real one does after a collision with a concurrent transaction.
        await work(txClient);
        return work(txClient);
      });

      await service.update(user.id, { password: 'N3wPassword' });

      expect(tx.user.update).toHaveBeenCalledTimes(2);
      expect(hash).toHaveBeenCalledTimes(1);
      expect(hashedBeforeTheTransaction).toEqual([true]);
    });

    it('passes on the failure of a transaction the database gave up on', async () => {
      const collision = prismaError('P2034');
      prisma.serializable.mockRejectedValue(collision);

      await expect(service.update(user.id, { role: EUserRole.Admin })).rejects.toBe(collision);
    });
  });

  describe('remove', () => {
    it('refuses to delete your own account before it goes to the database at all', async () => {
      await expect(refusalOf(service.remove(admin.id, admin.id))).resolves.toEqual({
        code: EApiErrorCode.CannotDeleteSelf,
        status: HttpStatus.CONFLICT,
      });

      expect(prisma.serializable).not.toHaveBeenCalled();
      expect(prisma.$transaction).not.toHaveBeenCalled();
      for (const query of [...Object.values(prisma.user), ...Object.values(tx.user)]) {
        expect(query).not.toHaveBeenCalled();
      }
    });

    it('refuses to delete the last admin before it writes anything', async () => {
      targetIs(admin);
      otherAdmins(0);

      await expect(refusalOf(service.remove(admin.id, 'someone-else'))).resolves.toEqual(lastAdmin);

      expect(tx.user.count).toHaveBeenCalledWith({
        where: { role: EUserRole.Admin, id: { not: admin.id } },
      });
      expectNoWrite();
      expectOnlyTheTransactionWasUsed();
    });

    it('deletes an admin while another admin remains', async () => {
      targetIs(admin);
      otherAdmins(1);

      await service.remove(admin.id, 'another-admin');

      expect(tx.user.delete).toHaveBeenCalledWith({ where: { id: admin.id } });
      expectOnlyTheTransactionWasUsed();
    });

    it('deletes a normal user even when no admin would be left to count', async () => {
      otherAdmins(0);

      await service.remove(user.id, admin.id);

      expect(tx.user.delete).toHaveBeenCalledWith({ where: { id: user.id } });
      expectOnlyTheTransactionWasUsed();
    });

    it('answers NotFound for an id that has no user and deletes nothing', async () => {
      targetIs(null);

      await expect(service.remove('missing', admin.id)).rejects.toBeInstanceOf(NotFoundException);

      expect(tx.user.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 'missing' } }),
      );
      expectNoWrite();
    });
  });
});
