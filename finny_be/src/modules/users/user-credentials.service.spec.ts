import { Prisma, UserStatus } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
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
  const tx = { user: { updateMany: jest.fn() } };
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
      tx.user.updateMany.mockResolvedValue({ count });

      await expect(
        service.confirmSignIn(tx as unknown as Prisma.TransactionClient, stored),
      ).resolves.toBe(expected);
      expect(tx.user.updateMany).toHaveBeenCalledWith({
        where: { id: stored.id, passwordHash: stored.passwordHash, status: UserStatus.ACTIVE },
        data: { lastLoginAt: expect.any(Date) as Date },
      });
    });
  });
});
