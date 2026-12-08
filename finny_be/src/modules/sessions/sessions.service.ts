import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';

export interface INewSession {
  id: string;
  userId: string;
  refreshTokenHash: string;
  expiresAt: Date;
}

/** A live session as a refresh needs it. */
export interface ISessionForRefresh {
  refreshTokenHash: string;
  user: IAuthUser;
}

export interface ISessionRotation {
  /** The hash the session must still hold for the swap to happen. */
  from: string;
  to: string;
  expiresAt: Date;
}

const OWNER_SELECT = { id: true, email: true, role: true } as const;

/**
 * The sessions table: one row per login, present for as long as the session is valid. This is the
 * only code that reads or writes it. Hashes are opaque here; the auth module computes them.
 */
@Injectable()
export class SessionsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Opens a session. The user's expired ones are deleted on the way: nothing else cleans them up. */
  async start(session: INewSession): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.session.deleteMany({
        where: { userId: session.userId, expiresAt: { lte: new Date() } },
      }),
      this.prisma.session.create({ data: session }),
    ]);
  }

  /**
   * Who a live session belongs to, as the user is now; `null` once it has ended or expired.
   * Runs on every authenticated request.
   */
  async findUser(id: string): Promise<IAuthUser | null> {
    const session = await this.prisma.session.findFirst({
      where: { id, expiresAt: { gt: new Date() } },
      select: { user: { select: OWNER_SELECT } },
    });
    return session ? { ...session.user, sessionId: id } : null;
  }

  async findForRefresh(id: string): Promise<ISessionForRefresh | null> {
    const session = await this.prisma.session.findFirst({
      where: { id, expiresAt: { gt: new Date() } },
      select: { refreshTokenHash: true, user: { select: OWNER_SELECT } },
    });
    return session
      ? {
          refreshTokenHash: session.refreshTokenHash,
          user: { ...session.user, sessionId: id },
        }
      : null;
  }

  /**
   * Replaces the refresh token of a live session, in one statement that only matches while `from`
   * is still the accepted one. `false`: another refresh of the same token got there first, or the
   * session expired meanwhile.
   */
  async rotate(id: string, { from, to, expiresAt }: ISessionRotation): Promise<boolean> {
    const { count } = await this.prisma.session.updateMany({
      where: { id, refreshTokenHash: from, expiresAt: { gt: new Date() } },
      data: { refreshTokenHash: to, expiresAt },
    });
    return count === 1;
  }

  /** Ends one session. Not an error when it is already gone. */
  async end(id: string): Promise<void> {
    await this.prisma.session.deleteMany({ where: { id } });
  }

  /**
   * Ends every session of a user. Pass the transaction that changes the user, so that the change
   * and the sign-out happen together or not at all.
   */
  async endAllOf(userId: string, client: Prisma.TransactionClient = this.prisma): Promise<void> {
    await client.session.deleteMany({ where: { userId } });
  }
}
