import { EUserRole } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { TUserCredentials, UserCredentialsService } from './user-credentials.service';

const stored: TUserCredentials = {
  id: 'user-1',
  email: 'ada@example.com',
  role: EUserRole.User,
  passwordHash: 'stored-password-hash',
  refreshTokenHash: 'stored-refresh-hash',
};

/** All a login or a refresh needs. No other column of the row is read. */
const CREDENTIAL_COLUMNS = {
  id: true,
  email: true,
  role: true,
  passwordHash: true,
  refreshTokenHash: true,
};

describe('UserCredentialsService', () => {
  const prisma = {
    user: { findUnique: jest.fn(), count: jest.fn(), update: jest.fn(), updateMany: jest.fn() },
  };
  const service = new UserCredentialsService(prisma as unknown as PrismaService);

  beforeEach(() => {
    jest.resetAllMocks();
    // What Prisma does for a row that is not there: `update` fails, `updateMany` matches nothing.
    prisma.user.update.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Record to update not found', {
        code: 'P2025',
        clientVersion: Prisma.prismaVersion.client,
      }),
    );
    prisma.user.updateMany.mockResolvedValue({ count: 0 });
  });

  describe.each([
    [
      'findByEmail',
      (): Promise<unknown> => service.findByEmail(stored.email),
      { email: stored.email },
    ],
    ['findById', (): Promise<unknown> => service.findById(stored.id), { id: stored.id }],
  ])('%s', (_name, find, where) => {
    it('reads only the credential columns of the one row', async () => {
      prisma.user.findUnique.mockResolvedValue(stored);

      await expect(find()).resolves.toBe(stored);
      expect(prisma.user.findUnique).toHaveBeenCalledWith({ where, select: CREDENTIAL_COLUMNS });
    });

    it('answers null when there is no such user', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(find()).resolves.toBeNull();
    });
  });

  describe('emailExists', () => {
    it.each([
      [true, 'an address that has an account', 1],
      [false, 'an address nobody registered', 0],
    ])('answers %s for %s', async (expected, _case, matches) => {
      prisma.user.count.mockResolvedValue(matches);

      await expect(service.emailExists(stored.email)).resolves.toBe(expected);
      expect(prisma.user.count).toHaveBeenCalledWith({ where: { email: stored.email } });
    });
  });

  describe('setRefreshTokenHash', () => {
    it('stores the hash that makes the next refresh token valid', async () => {
      prisma.user.updateMany.mockResolvedValue({ count: 1 });

      await service.setRefreshTokenHash(stored.id, 'new-hash');

      expect(prisma.user.updateMany).toHaveBeenCalledWith({
        where: { id: stored.id },
        data: { refreshTokenHash: 'new-hash' },
      });
    });

    it('signs out a user who no longer exists without an error', async () => {
      await expect(service.setRefreshTokenHash('deleted-user', null)).resolves.toBeUndefined();

      expect(prisma.user.updateMany).toHaveBeenCalledWith({
        where: { id: 'deleted-user' },
        data: { refreshTokenHash: null },
      });
    });
  });
});
