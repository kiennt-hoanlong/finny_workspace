import { ESessionState } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma, SessionEndReason } from '@prisma/client';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { TEnv } from '../../config/env.schema';
import { PrismaService } from '../../database/prisma.service';
import { HAS_RESIGNED_SQL, isResignedEverywhere } from '../users/active-user';

export interface INewSession {
  id: string;
  userId: string;
  refreshTokenHash: string;
  activeCompanyId: string | null;
  ip: string;
  userAgent: string | null;
  /** FIN-04: the Lark account that had Finny open; left out for a session opened in a browser. */
  larkOpenId?: string | null;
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

/** A session as the review screen lists it (FIN-01 UC 4.12). */
export interface IReviewedSession extends IOpenSession {
  userId: string;
  userName: string;
  workingCompanyName: string | null;
  lastActivityAt: Date;
  state: ESessionState;
}

type TOwnerRow = Pick<
  IAuthUser,
  'id' | 'email' | 'role' | 'mustChangePassword' | 'activeCompanyId' | 'hasResigned'
>;

/**
 * The sessions table: one row per login. A session is live while it has not ended and `expiresAt`
 * is ahead, and `expiresAt` is SESSION_MAX_HOURS after the login, however long nobody uses it (QT-07
 * a, issue #126). Ended sessions stay as history. This is the only code that reads or writes the
 * table; hashes are opaque here, the auth module computes them.
 */
@Injectable()
export class SessionsService {
  private readonly maxSeconds: number;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService<TEnv, true>,
  ) {
    this.maxSeconds = config.get('SESSION_MAX_HOURS', { infer: true }) * 3600;
  }

  /** Opens a session inside the transaction that records the login. */
  async start(tx: Prisma.TransactionClient, session: INewSession): Promise<void> {
    await tx.session.create({
      data: { ...session, expiresAt: new Date(Date.now() + this.maxSeconds * 1000) },
    });
  }

  /**
   * Who a live session belongs to, as the user is now; `null` once it has ended or expired. Runs
   * on every authenticated request and records it as the last activity, which the session screen
   * shows: one statement does both, so a request cannot slip in after the session expired. It sets
   * the limit again too, for a session the previous backend gave thirty minutes. The columns hold
   * UTC without a zone, so the clock is read in UTC whatever the server's zone.
   *
   * It also says whether the user has resigned everywhere. Such a user works in no company (UC 4.1
   * 5c), so none is answered; the row keeps the one chosen, for the day a record works again.
   */
  async findUser(id: string): Promise<IAuthUser | null> {
    const [owner] = await this.prisma.$queryRaw<TOwnerRow[]>`
      UPDATE "sessions" AS s
      SET "lastActivityAt" = timezone('UTC', now()),
          "expiresAt" = s."createdAt" + make_interval(secs => ${this.maxSeconds})
      FROM "users" AS u
      CROSS JOIN LATERAL (${HAS_RESIGNED_SQL}) AS r("hasResigned")
      WHERE s."id" = ${id}
        AND u."id" = s."userId"
        AND s."endedAt" IS NULL
        AND s."expiresAt" > timezone('UTC', now())
      RETURNING u."id", u."email", u."role", u."mustChangePassword",
                r."hasResigned",
                CASE WHEN r."hasResigned" THEN NULL ELSE s."activeCompanyId" END
                  AS "activeCompanyId"`;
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

  /**
   * FIN-04: the session goes on inside Lark, open as this Lark account. Nothing changes for a
   * session that has ended.
   */
  async setLarkOpener(id: string, larkOpenId: string): Promise<void> {
    await this.prisma.session.updateMany({
      where: { id, endedAt: null },
      data: { larkOpenId },
    });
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
  ): Promise<number> {
    return this.endWhere(client, { userId }, end);
  }

  /**
   * FIN-04 "Phiên mở qua tài khoản Lark cũ": ends the sessions of a user that were opened with
   * this Lark account as the one that had Finny open, however the person signed in. The session
   * that is making the change stays. A session opened in a browser has no Lark account and stays.
   */
  async endOpenedThroughLark(
    client: Prisma.TransactionClient,
    userId: string,
    larkOpenId: string,
    keptSessionId: string | null,
    end: ISessionEnd,
  ): Promise<number> {
    return this.endWhere(
      client,
      { userId, larkOpenId, ...(keptSessionId === null ? {} : { id: { not: keptSessionId } }) },
      end,
    );
  }

  /**
   * QT-49a b: removes the sessions that ended before `before`. A session ends when it is ended or
   * twelve hours after the login, whichever comes first (issue #126). Ending one that had already
   * run out moves `endedAt` and `expiresAt`, so the twelve hours are also counted from the login.
   * Answers how many went and the span of their starts.
   */
  async removeEndedBefore(
    before: Date,
  ): Promise<{ count: number; from: Date | null; to: Date | null }> {
    const where: Prisma.SessionWhereInput = {
      OR: [
        { endedAt: { lt: before } },
        { expiresAt: { lt: before } },
        { createdAt: { lt: new Date(before.getTime() - this.maxSeconds * 1000) } },
      ],
    };
    const span = await this.prisma.session.aggregate({
      where,
      _min: { createdAt: true },
      _max: { createdAt: true },
    });
    const { count } = await this.prisma.session.deleteMany({ where });
    return { count, from: span._min.createdAt, to: span._max.createdAt };
  }

  /**
   * The sessions of these users, newest first, narrowed to one state: open (live), expired (its
   * time ran out) or ended (by logout or by someone). For the review screen of FIN-01 UC 4.12.
   *
   * The open session of someone who resigned everywhere works in no company, as `findUser` answers
   * it (UC 4.1 5c), whatever the row keeps. A session already over keeps the company it worked in.
   */
  async findPageOf(
    userIds: string[],
    state: ESessionState | undefined,
    page: { skip: number; take: number },
  ): Promise<{ sessions: IReviewedSession[]; total: number }> {
    const now = new Date();
    const where: Prisma.SessionWhereInput = {
      userId: { in: userIds },
      ...this.stateWhere(state, now),
    };
    const [rows, total] = await Promise.all([
      this.prisma.session.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        ...page,
        select: {
          id: true,
          userId: true,
          user: { select: { name: true, employees: { select: { status: true } } } },
          ip: true,
          userAgent: true,
          activeCompany: { select: { name: true, shortName: true } },
          createdAt: true,
          lastActivityAt: true,
          expiresAt: true,
          endedAt: true,
        },
      }),
      this.prisma.session.count({ where }),
    ]);
    const sessions = rows.map((row) => {
      const sessionState = this.findState(row, now);
      const worksInNoCompany =
        sessionState === ESessionState.Open &&
        isResignedEverywhere(row.user.employees.map(({ status }) => status));
      return {
        id: row.id,
        userId: row.userId,
        userName: row.user.name,
        ip: row.ip,
        userAgent: row.userAgent,
        workingCompanyName:
          row.activeCompany && !worksInNoCompany
            ? (row.activeCompany.shortName ?? row.activeCompany.name)
            : null,
        startedAt: row.createdAt,
        lastActivityAt: row.lastActivityAt,
        endsBy: new Date(row.createdAt.getTime() + this.maxSeconds * 1000),
        state: sessionState,
      };
    });
    return { sessions, total };
  }

  /** Ends one live session, only if its owner is one of these users. `false`: no such session. */
  async endOneOfAny(
    userIds: string[],
    id: string,
    end: ISessionEnd,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<boolean> {
    const ended = await this.endWhere(
      client,
      { id, userId: { in: userIds }, expiresAt: { gt: new Date() } },
      end,
    );
    return ended === 1;
  }

  /**
   * Whether a change of roles ended this session while it was still live (FIN-01 UC 4.1, 6a). One
   * that had already run out by then was over before the roles changed. The end moved `expiresAt`,
   * so when it would have run out is worked out again from the login.
   */
  async wasEndedByRoleChange(id: string): Promise<boolean> {
    const session = await this.prisma.session.findFirst({
      where: { id, endReason: SessionEndReason.ROLE_CHANGED },
      select: { createdAt: true, endedAt: true },
    });
    if (!session?.endedAt) {
      return false;
    }
    return session.endedAt.getTime() < session.createdAt.getTime() + this.maxSeconds * 1000;
  }

  /**
   * Whether session `id` is the first one its user opened after `moment`: FIN-04 "Đăng nhập lần kế
   * tiếp sau khi tự liên kết" tells of a link at that login alone.
   */
  async isFirstOpenedSince(id: string, userId: string, moment: Date): Promise<boolean> {
    const session = await this.prisma.session.findFirst({
      where: { id, userId, createdAt: { gt: moment } },
      select: { createdAt: true },
    });
    if (!session) {
      return false;
    }
    const earlier = await this.prisma.session.count({
      where: { userId, createdAt: { gt: moment, lt: session.createdAt } },
    });
    return earlier === 0;
  }

  /** Whose session it is: the owner of a session, live or not. */
  async findOwnerId(id: string): Promise<string | null> {
    const session = await this.prisma.session.findFirst({
      where: { id },
      select: { userId: true },
    });
    return session?.userId ?? null;
  }

  private stateWhere(state: ESessionState | undefined, now: Date): Prisma.SessionWhereInput {
    switch (state) {
      case ESessionState.Open:
        return { endedAt: null, expiresAt: { gt: now } };
      case ESessionState.Expired:
        return { endedAt: null, expiresAt: { lte: now } };
      case ESessionState.Ended:
        return { endedAt: { not: null } };
      default:
        return {};
    }
  }

  private findState(row: { endedAt: Date | null; expiresAt: Date }, now: Date): ESessionState {
    if (row.endedAt !== null) {
      return ESessionState.Ended;
    }
    return row.expiresAt > now ? ESessionState.Open : ESessionState.Expired;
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
