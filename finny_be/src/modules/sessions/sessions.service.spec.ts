import { EUserRole } from '@finny/shared';
import { ConfigService } from '@nestjs/config';
import { Prisma, SessionEndReason } from '@prisma/client';
import { TEnv } from '../../config/env.schema';
import { PrismaService } from '../../database/prisma.service';
import { SessionsService } from './sessions.service';

const NOW = new Date('2026-06-01T12:00:00.000Z');
const SESSION_ID = 'session-1';
const SETTINGS: Record<string, number> = { SESSION_MAX_HOURS: 12, SESSION_IDLE_MINUTES: 30 };
/** Ended sessions stay in the table, so "live" has to say both. */
const LIVE = { endedAt: null, expiresAt: { gt: NOW } };

describe('SessionsService', () => {
  const prisma = {
    session: { create: jest.fn(), findFirst: jest.fn(), updateMany: jest.fn() },
    $queryRaw: jest.fn(),
  };
  const config = { get: (key: string) => SETTINGS[key] } as unknown as ConfigService<TEnv, true>;
  const service = new SessionsService(prisma as unknown as PrismaService, config);

  beforeEach(() => {
    jest.resetAllMocks();
    jest.useFakeTimers({ now: NOW });
    prisma.session.updateMany.mockResolvedValue({ count: 1 });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('opens a session that expires after the idle time, on the client it is given', async () => {
    const tx = { session: { create: jest.fn() } };
    const session = {
      id: SESSION_ID,
      userId: 'user-1',
      refreshTokenHash: 'a'.repeat(64),
      activeCompanyId: 'company-1',
      ip: '203.0.113.10',
      userAgent: 'Chrome',
    };

    await service.start(tx as unknown as Prisma.TransactionClient, session);

    expect(tx.session.create).toHaveBeenCalledWith({
      data: { ...session, expiresAt: new Date('2026-06-01T12:30:00.000Z') },
    });
    expect(prisma.session.create).not.toHaveBeenCalled();
  });

  describe('findUser', () => {
    const owner = {
      id: 'user-1',
      email: 'ada@example.com',
      role: EUserRole.User,
      mustChangePassword: false,
      activeCompanyId: null,
    };

    it('answers the owner of a live session together with the session id', async () => {
      prisma.$queryRaw.mockResolvedValue([owner]);

      await expect(service.findUser(SESSION_ID)).resolves.toEqual({
        ...owner,
        sessionId: SESSION_ID,
      });
    });

    it('answers null when the statement matched no live session', async () => {
      prisma.$queryRaw.mockResolvedValue([]);

      await expect(service.findUser(SESSION_ID)).resolves.toBeNull();
    });
  });

  it('rotates the refresh token only while the old one is still accepted, without moving the limits', async () => {
    await expect(service.rotate(SESSION_ID, 'old', 'new')).resolves.toBe(true);

    expect(prisma.session.updateMany).toHaveBeenCalledWith({
      where: { id: SESSION_ID, refreshTokenHash: 'old', ...LIVE },
      data: { refreshTokenHash: 'new' },
    });
  });

  it('reports a rotation that matched nothing', async () => {
    prisma.session.updateMany.mockResolvedValue({ count: 0 });

    await expect(service.rotate(SESSION_ID, 'old', 'new')).resolves.toBe(false);
  });

  it('moves a live session to a company only while its owner holds a role there', async () => {
    await expect(service.switchCompany(SESSION_ID, 'user-1', 'company-2')).resolves.toBe(true);

    expect(prisma.session.updateMany).toHaveBeenCalledWith({
      where: {
        id: SESSION_ID,
        userId: 'user-1',
        endedAt: null,
        user: { companyRoles: { some: { companyId: 'company-2' } } },
      },
      data: { activeCompanyId: 'company-2' },
    });
    prisma.session.updateMany.mockResolvedValue({ count: 0 });
    await expect(service.switchCompany(SESSION_ID, 'user-1', 'company-2')).resolves.toBe(false);
  });

  it('ends a session in place, with who and why, and only once', async () => {
    await service.end(SESSION_ID, { reason: SessionEndReason.LOGOUT, endedById: 'user-1' });

    expect(prisma.session.updateMany).toHaveBeenCalledWith({
      where: { id: SESSION_ID, endedAt: null },
      data: {
        endedAt: NOW,
        expiresAt: NOW,
        endReason: SessionEndReason.LOGOUT,
        endedById: 'user-1',
      },
    });
  });

  it('ends every open session of a user on the client of the change that causes it', async () => {
    const tx = { session: { updateMany: jest.fn().mockResolvedValue({ count: 2 }) } };

    await service.endAllOf(
      'user-1',
      { reason: SessionEndReason.ROLE_CHANGED },
      tx as unknown as Prisma.TransactionClient,
    );

    expect(tx.session.updateMany).toHaveBeenCalledWith({
      where: { userId: 'user-1', endedAt: null },
      data: {
        endedAt: NOW,
        expiresAt: NOW,
        endReason: SessionEndReason.ROLE_CHANGED,
        endedById: null,
      },
    });
    expect(prisma.session.updateMany).not.toHaveBeenCalled();
  });

  describe('the sessions working at a company (FIN-01 QT-16.2 a)', () => {
    const tx = { session: { count: jest.fn(), updateMany: jest.fn() } };
    const client = tx as unknown as Prisma.TransactionClient;

    it('counts the live sessions working there, on the client it is given', async () => {
      tx.session.count.mockResolvedValue(3);

      await expect(service.countOpenAt('company-1', client)).resolves.toBe(3);
      expect(tx.session.count).toHaveBeenCalledWith({
        where: { activeCompanyId: 'company-1', ...LIVE },
      });
    });

    it('ends every live session working there, says how many, and names who ended them', async () => {
      tx.session.updateMany.mockResolvedValue({ count: 3 });

      await expect(
        service.endAllAt(
          'company-1',
          { reason: SessionEndReason.COMPANY_DEACTIVATED, endedById: 'admin-1' },
          client,
        ),
      ).resolves.toBe(3);
      expect(tx.session.updateMany).toHaveBeenCalledWith({
        where: { activeCompanyId: 'company-1', expiresAt: { gt: NOW }, endedAt: null },
        data: {
          endedAt: NOW,
          expiresAt: NOW,
          endReason: SessionEndReason.COMPANY_DEACTIVATED,
          endedById: 'admin-1',
        },
      });
      expect(prisma.session.updateMany).not.toHaveBeenCalled();
    });
  });
});
