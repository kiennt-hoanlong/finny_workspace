import { EUserRole } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { INewSession, SessionsService } from './sessions.service';

const NOW = new Date('2026-06-01T12:00:00.000Z');
const SESSION_ID = 'session-1';
const owner = { id: 'user-1', email: 'ada@example.com', role: EUserRole.User };

/** All that is read of the user behind a session. No hash of any kind. */
const OWNER_COLUMNS = { id: true, email: true, role: true };
/** A session counts until the instant it expires, and not at that instant. */
const LIVE = { id: SESSION_ID, expiresAt: { gt: NOW } };

describe('SessionsService', () => {
  const prisma = {
    session: {
      deleteMany: jest.fn(),
      create: jest.fn(),
      findFirst: jest.fn(),
      updateMany: jest.fn(),
    },
    $transaction: jest.fn(),
  };
  const service = new SessionsService(prisma as unknown as PrismaService);

  beforeEach(() => {
    jest.resetAllMocks();
    // Only the clock is frozen; nothing here waits on a timer.
    jest.useFakeTimers({ now: NOW });
    prisma.$transaction.mockResolvedValue([]);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('start', () => {
    const session: INewSession = {
      id: SESSION_ID,
      userId: owner.id,
      refreshTokenHash: 'a'.repeat(64),
      expiresAt: new Date('2026-06-08T12:00:00.000Z'),
    };

    it('stores the session as given and sweeps in the same transaction', async () => {
      prisma.session.deleteMany.mockReturnValue('the sweep');
      prisma.session.create.mockReturnValue('the new session');

      await expect(service.start(session)).resolves.toBeUndefined();

      expect(prisma.session.create).toHaveBeenCalledWith({ data: session });
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(prisma.$transaction).toHaveBeenCalledWith(['the sweep', 'the new session']);
    });

    it('sweeps only sessions of this user that have expired, never a live one or one of somebody else', async () => {
      await service.start(session);

      // The exact opposite of what counts as live, so no row is both swept and still accepted.
      expect(prisma.session.deleteMany).toHaveBeenCalledTimes(1);
      expect(prisma.session.deleteMany).toHaveBeenCalledWith({
        where: { userId: owner.id, expiresAt: { lte: NOW } },
      });
    });

    it('fails when the transaction fails, so no token is handed out for a session that was not stored', async () => {
      const failure = new Error('connection lost');
      prisma.$transaction.mockRejectedValue(failure);

      await expect(service.start(session)).rejects.toBe(failure);
    });
  });

  describe('findUser', () => {
    it('answers the owner of a live session as the row says now, with the session id', async () => {
      prisma.session.findFirst.mockResolvedValue({ user: { ...owner, role: EUserRole.Admin } });

      await expect(service.findUser(SESSION_ID)).resolves.toEqual({
        ...owner,
        role: EUserRole.Admin,
        sessionId: SESSION_ID,
      });
      expect(prisma.session.findFirst).toHaveBeenCalledWith({
        where: LIVE,
        select: { user: { select: OWNER_COLUMNS } },
      });
    });

    it('answers null for a session that has ended or expired', async () => {
      prisma.session.findFirst.mockResolvedValue(null);

      await expect(service.findUser(SESSION_ID)).resolves.toBeNull();
    });
  });

  describe('findForRefresh', () => {
    it('answers the hash a live session accepts next and its owner', async () => {
      prisma.session.findFirst.mockResolvedValue({ refreshTokenHash: 'current-hash', user: owner });

      await expect(service.findForRefresh(SESSION_ID)).resolves.toEqual({
        refreshTokenHash: 'current-hash',
        user: { ...owner, sessionId: SESSION_ID },
      });
      expect(prisma.session.findFirst).toHaveBeenCalledWith({
        where: LIVE,
        select: { refreshTokenHash: true, user: { select: OWNER_COLUMNS } },
      });
    });

    it('answers null for a session that has ended or expired', async () => {
      prisma.session.findFirst.mockResolvedValue(null);

      await expect(service.findForRefresh(SESSION_ID)).resolves.toBeNull();
    });
  });

  describe('rotate', () => {
    const rotation = {
      from: 'presented-hash',
      to: 'next-hash',
      expiresAt: new Date('2026-06-08T12:00:00.000Z'),
    };

    it('swaps the hash and the expiry in one statement that only matches a live session whose hash is still the old one', async () => {
      prisma.session.updateMany.mockResolvedValue({ count: 1 });

      await expect(service.rotate(SESSION_ID, rotation)).resolves.toBe(true);

      expect(prisma.session.updateMany).toHaveBeenCalledTimes(1);
      expect(prisma.session.updateMany).toHaveBeenCalledWith({
        // An expired session is not brought back by a refresh that started just before its end.
        where: { ...LIVE, refreshTokenHash: rotation.from },
        data: { refreshTokenHash: rotation.to, expiresAt: rotation.expiresAt },
      });
    });

    it('answers false when the statement matched nothing: another refresh got there first, or the session expired', async () => {
      prisma.session.updateMany.mockResolvedValue({ count: 0 });

      await expect(service.rotate(SESSION_ID, rotation)).resolves.toBe(false);
    });
  });

  describe('end', () => {
    it('deletes the one session', async () => {
      prisma.session.deleteMany.mockResolvedValue({ count: 1 });

      await service.end(SESSION_ID);

      expect(prisma.session.deleteMany).toHaveBeenCalledWith({ where: { id: SESSION_ID } });
    });

    it('is not an error for a session that is already gone', async () => {
      prisma.session.deleteMany.mockResolvedValue({ count: 0 });

      await expect(service.end('ended-before')).resolves.toBeUndefined();
    });
  });

  describe('endAllOf', () => {
    it('deletes every session of the user on the transaction it is given, so it commits or rolls back with it', async () => {
      const tx = { session: { deleteMany: jest.fn().mockResolvedValue({ count: 3 }) } };

      await service.endAllOf(owner.id, tx as unknown as Prisma.TransactionClient);

      expect(tx.session.deleteMany).toHaveBeenCalledWith({ where: { userId: owner.id } });
      expect(prisma.session.deleteMany).not.toHaveBeenCalled();
    });

    it('deletes them at once when no transaction is given', async () => {
      prisma.session.deleteMany.mockResolvedValue({ count: 0 });

      await expect(service.endAllOf(owner.id)).resolves.toBeUndefined();

      expect(prisma.session.deleteMany).toHaveBeenCalledWith({ where: { userId: owner.id } });
    });
  });
});
