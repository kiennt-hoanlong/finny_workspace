import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma, SessionEndReason } from '@prisma/client';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { TEnv } from '../../config/env.schema';
import { PrismaService } from '../../database/prisma.service';

export interface INewSession {
  id: string;
  userId: string;
  refreshTokenHash: string;
  activeCompanyId: string | null;
  ip: string;
  userAgent: string | null;
}

export interface ISessionForRefresh {
  refreshTokenHash: string;
  userId: string;
}

export interface ISessionEnd {
  reason: SessionEndReason;
  endedById?: string | null;
}

export interface IOpenSession {
  id: string;
  ip: string | null;
  userAgent: string | null;
  startedAt: Date;
  /** The session ends here at the latest, however active it stays. */
  endsBy: Date;
}

type TOwnerRow = Pick<
  IAuthUser,
  'id' | 'email' | 'role' | 'mustChangePassword' | 'activeCompanyId'
>;

/**
 * The sessions table: one row per login. A session is live while it has not ended and `expiresAt`
 * is ahead, and `expiresAt` is the earlier of "login + SESSION_MAX_HOURS" and "last request +
 * SESSION_IDLE_MINUTES". Ended sessions stay as history. This is the only code that reads or writes
 * the table; hashes are opaque here, the auth module computes them.
 */
@Injectable()
export class SessionsService {
  private readonly maxSeconds: number;

  private readonly idleSeconds: number;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService<TEnv, true>,
  ) {
    this.maxSeconds = config.get('SESSION_MAX_HOURS', { infer: true }) * 3600;
    this.idleSeconds = config.get('SESSION_IDLE_MINUTES', { infer: true }) * 60;
  }

  /** Opens a session inside the transaction that records the login. */
  async start(tx: Prisma.TransactionClient, session: INewSession): Promise<void> {
    const seconds = Math.min(this.idleSeconds, this.maxSeconds);
    await tx.session.create({
      data: { ...session, expiresAt: new Date(Date.now() + seconds * 1000) },
    });
  }

  /**
   * Who a live session belongs to, as the user is now; `null` once it has ended or expired. Runs
   * on every authenticated request and counts as activity: one statement both checks the session
   * and moves its idle limit, so a request cannot slip in after the session expired. The columns
   * hold UTC without a zone, so the clock is read in UTC whatever the server's zone.
   */
  async findUser(id: string): Promise<IAuthUser | null> {
    const [owner] = await this.prisma.$queryRaw<TOwnerRow[]>`
      UPDATE "sessions" AS s
      SET "lastActivityAt" = timezone('UTC', now()),
          "expiresAt" = LEAST(
            s."createdAt" + make_interval(secs => ${this.maxSeconds}),
            timezone('UTC', now()) + make_interval(secs => ${this.idleSeconds})
          )
      FROM "users" AS u
      WHERE s."id" = ${id}
        AND u."id" = s."userId"
        AND s."endedAt" IS NULL
        AND s."expiresAt" > timezone('UTC', now())
      RETURNING u."id", u."email", u."role", u."mustChangePassword",
                s."activeCompanyId" AS "activeCompanyId"`;
    return owner ? { ...owner, sessionId: id } : null;
  }

  async findForRefresh(id: string): Promise<ISessionForRefresh | null> {
    return this.prisma.session.findFirst({
      where: { id, endedAt: null, expiresAt: { gt: new Date() } },
      select: { refreshTokenHash: true, userId: true },
    });
  }

  /**
   * Replaces the refresh token of a live session, in one statement that only matches while `from`
   * is still the accepted one. `false`: another refresh of the same token got there first, or the
   * session ended meanwhile. The session's time limits do not move.
   */
  async rotate(id: string, from: string, to: string): Promise<boolean> {
    const { count } = await this.prisma.session.updateMany({
      where: { id, refreshTokenHash: from, endedAt: null, expiresAt: { gt: new Date() } },
      data: { refreshTokenHash: to },
    });
    return count === 1;
  }

  /**
   * Moves a live session to another company, in one statement that only matches while the user
   * holds a role there. `false`: no role (any more), or the session has ended.
   */
  async switchCompany(id: string, userId: string, companyId: string): Promise<boolean> {
    const { count } = await this.prisma.session.updateMany({
      where: { id, userId, endedAt: null, user: { companyRoles: { some: { companyId } } } },
      data: { activeCompanyId: companyId },
    });
    return count === 1;
  }

  /** The live sessions of a user, oldest first. */
  async findOpenOf(userId: string): Promise<IOpenSession[]> {
    const sessions = await this.prisma.session.findMany({
      where: { userId, endedAt: null, expiresAt: { gt: new Date() } },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: { id: true, ip: true, userAgent: true, createdAt: true },
    });
    return sessions.map(({ createdAt, ...session }) => ({
      ...session,
      startedAt: createdAt,
      endsBy: new Date(createdAt.getTime() + this.maxSeconds * 1000),
    }));
  }

  /** How many live sessions a user has: what locking the account will end. */
  countOpenOf(userId: string, client: Prisma.TransactionClient = this.prisma): Promise<number> {
    return client.session.count({
      where: { userId, endedAt: null, expiresAt: { gt: new Date() } },
    });
  }

  /** How many live sessions work in a company: what deactivating it will end (QT-16.2 a). */
  countOpenAt(companyId: string, client: Prisma.TransactionClient = this.prisma): Promise<number> {
    return client.session.count({
      where: { activeCompanyId: companyId, endedAt: null, expiresAt: { gt: new Date() } },
    });
  }

  /**
   * Ends every live session working in a company, as deactivating it does (FIN-01 QT-07 d,
   * QT-16.2 a). Pass the transaction of the deactivation. Answers how many it ended.
   */
  endAllAt(
    companyId: string,
    end: ISessionEnd,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<number> {
    return this.endWhere(
      client,
      { activeCompanyId: companyId, expiresAt: { gt: new Date() } },
      end,
    );
  }

  /** Ends one live session, only if it is this user's. `false`: there is no such session. */
  async endOneOf(
    userId: string,
    id: string,
    end: ISessionEnd,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<boolean> {
    const ended = await this.endWhere(client, { id, userId, expiresAt: { gt: new Date() } }, end);
    return ended === 1;
  }

  /** Ends one session in place. Not an error when it has already ended. */
  async end(id: string, end: ISessionEnd): Promise<void> {
    await this.endWhere(this.prisma, { id }, end);
  }

  /**
   * Ends every session of a user. Pass the transaction that changes the user, so that the change
   * and the sign-out happen together or not at all.
   */
  async endAllOf(
    userId: string,
    end: ISessionEnd,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<void> {
    await this.endWhere(client, { userId }, end);
  }

  private async endWhere(
    client: Prisma.TransactionClient,
    where: Prisma.SessionWhereInput,
    { reason, endedById = null }: ISessionEnd,
  ): Promise<number> {
    const now = new Date();
    const { count } = await client.session.updateMany({
      where: { ...where, endedAt: null },
      // `expiresAt` moves too: the previous backend only reads that column.
      data: { endedAt: now, expiresAt: now, endReason: reason, endedById },
    });
    return count;
  }
}
