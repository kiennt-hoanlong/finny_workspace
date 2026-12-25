import { Prisma, UserStatus } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { RESIGNED_USER_WHERE } from './active-user';
import { TUserCredentials, UserCredentialsService } from './user-credentials.service';

const EMAIL = 'ada@example.com';
const stored: TUserCredentials = {
  id: 'user-1',
  passwordHash: 'stored-password-hash',
  status: UserStatus.ACTIVE,
  mustChangePassword: false,
  tempPasswordUntil: null,
  defaultCompanyId: null,
};

/** All a login needs. No other column of the row is read. */
const CREDENTIAL_COLUMNS = {
  id: true,
  passwordHash: true,
  status: true,
  mustChangePassword: true,
  tempPasswordUntil: true,
  defaultCompanyId: true,
};

describe('UserCredentialsService', () => {
  const prisma = { user: { findUnique: jest.fn() } };
  const tx = { user: { updateMany: jest.fn(), create: jest.fn() }, $executeRaw: jest.fn() };
  const client = tx as unknown as Prisma.TransactionClient;
  const service = new UserCredentialsService(prisma as unknown as PrismaService);

  beforeEach(() => {
    jest.resetAllMocks();
  });

  describe('findByEmail', () => {
    it('reads only the credential columns of the one row', async () => {
      prisma.user.findUnique.mockResolvedValue(stored);

      await expect(service.findByEmail(EMAIL)).resolves.toBe(stored);
      expect(prisma.user.findUnique).toHaveBeenCalledWith({
        where: { email: EMAIL },
        select: CREDENTIAL_COLUMNS,
      });
    });

    it('answers null when there is no such user', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(service.findByEmail('nobody@example.com')).resolves.toBeNull();
    });
  });

  describe('confirmSignIn', () => {
    it.each([
      [true, 'the account is still the one that was checked', 1],
      [false, 'the password was replaced or the account locked meanwhile', 0],
    ])('answers %s when %s', async (expected, _case, count) => {
      tx.$executeRaw.mockResolvedValue(count);

      await expect(service.confirmSignIn(client, stored)).resolves.toBe(expected);

      const [[sql, ...values]] = tx.$executeRaw.mock.calls as [[string[], ...unknown[]]];
      // Only the login stamp: `updatedAt` is left alone, a login is not a change of the account.
      expect(sql.join('?')).toMatch(
        /UPDATE "users" SET "lastLoginAt" = timezone\('UTC', now\(\)\)\s+WHERE "id" = \? AND "passwordHash" = \? AND "status" = 'ACTIVE'/,
      );
      expect(values).toEqual([stored.id, stored.passwordHash]);
    });
  });

  describe('a temporary password', () => {
    const validUntil = new Date('2027-01-06T02:15:00.000Z');
    const password = { password: 'Xk7m2Qp9abcd', passwordHash: 'new-hash', validUntil };
    const asTemporary = {
      passwordHash: 'new-hash',
      mustChangePassword: true,
      tempPasswordUntil: validUntil,
    };
    const opened = {
      ...asTemporary,
      status: UserStatus.ACTIVE,
      lockedAt: null,
      lockedById: null,
      isEmergencyLocked: false,
    };

    it('is the only password a new account has, and its plain form is never stored', async () => {
      const account = { email: EMAIL, name: 'Ada', phone: null };

      await service.create(client, account, password);

      expect(tx.user.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: { ...account, ...asTemporary } }),
      );
      expect(JSON.stringify(tx.user.create.mock.calls)).not.toContain(password.password);
      expect(tx.user.create.mock.calls[0]).not.toHaveProperty('0.select.passwordHash');
    });

    it.each([
      [true, 1],
      [false, 0],
    ])(
      'comes with an unlock, which only matches what a person may open again on screen (%s)',
      async (expected, count) => {
        tx.user.updateMany.mockResolvedValue({ count });

        await expect(service.unlock(client, stored.id, password)).resolves.toBe(expected);
        expect(tx.user.updateMany).toHaveBeenCalledWith({
          where: {
            id: stored.id,
            status: UserStatus.LOCKED,
            isEmergencyLocked: false,
            NOT: RESIGNED_USER_WHERE,
          },
          data: opened,
        });
      },
    );

    it('comes with an unlock by document, which matches an emergency lock too (QT-48 d)', async () => {
      tx.user.updateMany.mockResolvedValue({ count: 1 });

      await expect(service.unlockByDocument(client, stored.id, password)).resolves.toBe(true);
      expect(tx.user.updateMany).toHaveBeenCalledWith({
        where: { id: stored.id, status: UserStatus.LOCKED, NOT: RESIGNED_USER_WHERE },
        data: opened,
      });
    });
  });
});
