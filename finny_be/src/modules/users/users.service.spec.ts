import { EUserRole } from '@finny/shared';
import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { IUserView, USER_VIEW_SELECT } from './user.view';
import { UsersService } from './users.service';

const user: IUserView = {
  id: 'user-1',
  email: 'ada@example.com',
  name: 'Ada',
  role: EUserRole.User,
  emailVerifiedAt: null,
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  updatedAt: new Date('2026-01-02T00:00:00.000Z'),
};

describe('UsersService', () => {
  const prisma = { user: { findUnique: jest.fn() } };
  const service = new UsersService(prisma as unknown as PrismaService);

  beforeEach(() => {
    jest.resetAllMocks();
    prisma.user.findUnique.mockResolvedValue(user);
  });

  it('findOne selects exactly the view columns', async () => {
    await expect(service.findOne(user.id)).resolves.toBe(user);

    expect(prisma.user.findUnique).toHaveBeenCalledWith({
      where: { id: user.id },
      select: USER_VIEW_SELECT,
    });
  });

  it('the view columns hold no secret, so no response can carry a hash', () => {
    expect(USER_VIEW_SELECT).not.toHaveProperty('passwordHash');
  });

  it('findOne answers NotFound for an id that has no user', async () => {
    prisma.user.findUnique.mockResolvedValue(null);

    await expect(service.findOne('missing')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('findEmail reads the address only, and answers null for an id that has no user', async () => {
    prisma.user.findUnique.mockResolvedValueOnce({ email: user.email }).mockResolvedValueOnce(null);

    await expect(service.findEmail(user.id)).resolves.toBe(user.email);
    await expect(service.findEmail('missing')).resolves.toBeNull();
    expect(prisma.user.findUnique).toHaveBeenCalledWith({
      where: { id: user.id },
      select: { email: true },
    });
  });
});
