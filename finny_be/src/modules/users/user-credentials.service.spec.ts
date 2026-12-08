import { EUserRole } from '@finny/shared';
import { PrismaService } from '../../database/prisma.service';
import { TUserCredentials, UserCredentialsService } from './user-credentials.service';

const stored: TUserCredentials = {
  id: 'user-1',
  email: 'ada@example.com',
  role: EUserRole.User,
  passwordHash: 'stored-password-hash',
};

/** All a login needs. No other column of the row is read. */
const CREDENTIAL_COLUMNS = { id: true, email: true, role: true, passwordHash: true };

describe('UserCredentialsService', () => {
  const prisma = { user: { findUnique: jest.fn(), count: jest.fn() } };
  const service = new UserCredentialsService(prisma as unknown as PrismaService);

  beforeEach(() => {
    jest.resetAllMocks();
  });

  describe('findByEmail', () => {
    it('reads only the credential columns of the one row', async () => {
      prisma.user.findUnique.mockResolvedValue(stored);

      await expect(service.findByEmail(stored.email)).resolves.toBe(stored);
      expect(prisma.user.findUnique).toHaveBeenCalledWith({
        where: { email: stored.email },
        select: CREDENTIAL_COLUMNS,
      });
    });

    it('answers null when there is no such user', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(service.findByEmail('nobody@example.com')).resolves.toBeNull();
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
});
