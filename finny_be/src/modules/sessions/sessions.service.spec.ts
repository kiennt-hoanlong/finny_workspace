import { ESessionState, EUserRole } from '@finny/shared';
import { ConfigService } from '@nestjs/config';
import { Prisma, SessionEndReason } from '@prisma/client';
import { TEnv } from '../../config/env.schema';
import { PrismaService } from '../../database/prisma.service';
import { SessionsService } from './sessions.service';

const NOW = new Date('2026-06-01T12:00:00.000Z');
const SESSION_ID = 'session-1';
const SETTINGS: Record<string, number> = { SESSION_MAX_HOURS: 12 };
/** Ended sessions stay in the table, so "live" has to say both. */
const LIVE = { endedAt: null, expiresAt: { gt: NOW } };

describe('SessionsService', () => {
  const prisma = {
    session: {
      create: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      updateMany: jest.fn(),
    },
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

  it('opens a session that expires twelve hours after the login, on the client it is given', async () => {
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
      data: { ...session, expiresAt: new Date('2026-06-02T00:00:00.000Z') },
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
      hasResigned: false,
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

  it('ends every open session of a user on the client of the change that causes it, and counts them', async () => {
    const tx = { session: { updateMany: jest.fn().mockResolvedValue({ count: 2 }) } };

    const ended = await service.endAllOf(
      'user-1',
      { reason: SessionEndReason.ROLE_CHANGED },
      tx as unknown as Prisma.TransactionClient,
    );

    expect(ended).toBe(2);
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

  describe('wasEndedByRoleChange', () => {
    const MINUTE = 60_000;
    const before = (minutes: number): Date => new Date(NOW.getTime() - minutes * MINUTE);

    it('asks for that reason only', async () => {
      prisma.session.findFirst.mockResolvedValue(null);

      await expect(service.wasEndedByRoleChange(SESSION_ID)).resolves.toBe(false);

      expect(prisma.session.findFirst).toHaveBeenCalledWith({
        where: { id: SESSION_ID, endReason: SessionEndReason.ROLE_CHANGED },
        select: { createdAt: true, endedAt: true },
      });
    });

    it.each([
      ['an hour after the login', 60, true],
      ['a minute before its twelfth hour', 12 * 60 - 1, true],
      ['as its twelfth hour ran out', 12 * 60, false],
    ])(
      'tells whether the session was live when it ended: %s',
      async (_when, startedAgo, expected) => {
        prisma.session.findFirst.mockResolvedValue({
          createdAt: before(startedAgo),
          endedAt: NOW,
        });

        await expect(service.wasEndedByRoleChange(SESSION_ID)).resolves.toBe(expected);
      },
    );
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

  describe('the sessions of other users (FIN-01 UC 4.12)', () => {
    const row = {
      id: SESSION_ID,
      userId: 'user-1',
      user: { name: 'Trưởng bộ phận QC', employees: [{ status: 'ACTIVE' }] },
      ip: '203.0.113.10',
      userAgent: 'Mozilla/5.0 (Windows NT 10.0) Chrome/120.0 Safari/537.36',
      activeCompany: { name: 'Mindra', shortName: null },
      createdAt: new Date('2026-06-01T08:00:00.000Z'),
      lastActivityAt: new Date('2026-06-01T11:50:00.000Z'),
      expiresAt: new Date('2026-06-01T12:20:00.000Z'),
      endedAt: null,
    };

    it('pages the open sessions of the users, newest first (H26)', async () => {
      prisma.session.findMany.mockResolvedValue([row]);
      prisma.session.count.mockResolvedValue(1);

      const page = await service.findPageOf(['user-1'], ESessionState.Open, { skip: 0, take: 50 });

      expect(prisma.session.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId: { in: ['user-1'] }, ...LIVE },
          orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
          skip: 0,
          take: 50,
        }),
      );
      expect(page).toEqual({
        total: 1,
        sessions: [
          expect.objectContaining({
            id: SESSION_ID,
            userName: 'Trưởng bộ phận QC',
            workingCompanyName: 'Mindra',
            state: ESessionState.Open,
            endsBy: new Date('2026-06-01T20:00:00.000Z'),
          }),
        ],
      });
    });

    it.each([
      ['resigned everywhere', ['RESIGNED', 'RESIGNED'], null],
      ['still working at one company', ['RESIGNED', 'ACTIVE'], 'Mindra'],
      ['without any record', [], 'Mindra'],
    ] as const)(
      'names the company of the open session of someone %s as the server works it out (E96)',
      async (_who, statuses, expected) => {
        const employees = statuses.map((status) => ({ status }));
        prisma.session.findMany.mockResolvedValue([{ ...row, user: { ...row.user, employees } }]);
        prisma.session.count.mockResolvedValue(1);

        const page = await service.findPageOf(['user-1'], undefined, { skip: 0, take: 50 });

        expect(page.sessions[0]?.workingCompanyName).toBe(expected);
      },
    );

    it.each([
      [ESessionState.Expired, { endedAt: null, expiresAt: { lte: NOW } }],
      [ESessionState.Ended, { endedAt: { not: null } }],
    ])('filters %s sessions', async (state, where) => {
      prisma.session.findMany.mockResolvedValue([]);
      prisma.session.count.mockResolvedValue(0);

      await service.findPageOf(['user-1'], state, { skip: 0, take: 50 });

      expect(prisma.session.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { userId: { in: ['user-1'] }, ...where } }),
      );
    });

    it('tells an expired and an ended session apart, each with the company it worked in (E97)', async () => {
      const leaver = { ...row.user, employees: [{ status: 'RESIGNED' }] };
      prisma.session.findMany.mockResolvedValue([
        { ...row, user: leaver, expiresAt: new Date('2026-06-01T11:00:00.000Z') },
        { ...row, user: leaver, endedAt: NOW, expiresAt: NOW },
      ]);
      prisma.session.count.mockResolvedValue(2);

      const { sessions } = await service.findPageOf(['user-1'], undefined, { skip: 0, take: 50 });

      expect(sessions.map(({ state }) => state)).toEqual([
        ESessionState.Expired,
        ESessionState.Ended,
      ]);
      expect(sessions.map(({ workingCompanyName }) => workingCompanyName)).toEqual([
        'Mindra',
        'Mindra',
      ]);
    });

    it('ends a live session only when its owner is among the users (H28, R20)', async () => {
      const ended = await service.endOneOfAny(['user-1'], SESSION_ID, {
        reason: SessionEndReason.ENDED_BY_ADMIN,
        endedById: 'admin-1',
      });

      expect(ended).toBe(true);
      expect(prisma.session.updateMany).toHaveBeenCalledWith({
        where: {
          id: SESSION_ID,
          userId: { in: ['user-1'] },
          expiresAt: { gt: NOW },
          endedAt: null,
        },
        data: {
          endedAt: NOW,
          expiresAt: NOW,
          endReason: SessionEndReason.ENDED_BY_ADMIN,
          endedById: 'admin-1',
        },
      });
    });
  });
});
