import { createHash } from 'node:crypto';
import { ELoginMethod } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { LoginFailureReason, LoginResult, Prisma } from '@prisma/client';
import { TEnv } from '../../config/env.schema';
import { PrismaService } from '../../database/prisma.service';

/** What stands in for the address when the socket gave none; the columns cannot be empty. */
export const UNKNOWN_IP = '0.0.0.0';

export interface ILoginTry {
  lockedUntil: Date | null;
  /** A wrong password on this try locks the pair. */
  isLast: boolean;
  /**
   * Counted past the limit while no lock is stored: the try that reached the limit is still
   * checking its password, or it died before locking. This try has to lock the pair itself, or
   * the count would stay past the limit for ever.
   */
  isOverLimit: boolean;
}

export interface ILock {
  lockedUntil: Date;
  /** Only the caller whose statement set the lock announces it. */
  isStarter: boolean;
}

export interface ILoginAttemptRecord {
  emailInput: string;
  userId: string | null;
  ip: string;
  method: ELoginMethod;
  failureReason: LoginFailureReason | null;
}

export interface IRemovedLock {
  ip: string;
  lockedUntil: Date;
}

export interface IRunningLock extends IRemovedLock {
  lockedAt: Date;
  /** How many wrong passwords in a row started the lock (FIN-01 QT-05 b). */
  failedAttempts: number;
}

interface ICounterRow {
  attempts: number;
  lockedUntil: Date | null;
}

/**
 * Wrong passwords per pair of email and IP address (FIN-01 QT-05), and the history of login
 * attempts (QT-06). The count lives in Postgres because it never expires and because a lock is
 * saved together with its audit line. If the database is down, login fails: it never skips the
 * check.
 */
@Injectable()
export class LoginAttemptsService {
  private readonly maxAttempts: number;

  private readonly lockSeconds: number;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService<TEnv, true>,
  ) {
    this.maxAttempts = config.get('LOGIN_MAX_ATTEMPTS', { infer: true });
    this.lockSeconds = config.get('LOGIN_LOCK_MINUTES', { infer: true }) * 60;
  }

  static hashEmail(email: string): string {
    return createHash('sha256').update(email).digest('hex');
  }

  /**
   * `hashEmail` and `findLocks` as a condition of someone else's SQL statement: whether a pair of
   * the email in column `email` and any IP address is locked now. For a query that has to filter
   * and page by it, as the list of users does; this table and the way an email is hashed stay
   * defined here.
   */
  static composeIsLockedNowSql(email: Prisma.Sql): Prisma.Sql {
    return Prisma.sql`EXISTS (
      SELECT 1 FROM "login_failure_counters" AS locked_pair
      WHERE locked_pair."emailHash" = encode(sha256(convert_to(${email}, 'UTF8')), 'hex')
        AND locked_pair."lockedUntil" > timezone('UTC', now())
    )`;
  }

  /**
   * Takes one try, in one statement, before the password is checked: tries that arrive together
   * each get their own number, so at most LOGIN_MAX_ATTEMPTS passwords are ever checked. A try
   * made while the pair is locked is not counted, and the first one after a lock starts from 1.
   */
  async begin(emailHash: string, ip: string): Promise<ILoginTry> {
    // The columns hold UTC without a zone, so the clock is read in UTC whatever the server's zone.
    const [row] = await this.prisma.$queryRaw<ICounterRow[]>`
      INSERT INTO "login_failure_counters" AS c ("emailHash", "ip", "attempts", "updatedAt")
      VALUES (${emailHash}, ${ip}::inet, 1, timezone('UTC', now()))
      ON CONFLICT ("emailHash", "ip") DO UPDATE SET
        "attempts" = CASE
          WHEN c."lockedUntil" > timezone('UTC', now()) THEN c."attempts"
          WHEN c."lockedUntil" IS NOT NULL THEN 1
          ELSE c."attempts" + 1
        END,
        "lockedUntil" = CASE
          WHEN c."lockedUntil" > timezone('UTC', now()) THEN c."lockedUntil"
        END,
        "updatedAt" = timezone('UTC', now())
      RETURNING c."attempts", c."lockedUntil"`;
    if (!row) {
      throw new Error('The login try was not counted');
    }
    const isCounting = row.lockedUntil === null;
    return {
      lockedUntil: row.lockedUntil,
      isLast: isCounting && row.attempts === this.maxAttempts,
      isOverLimit: isCounting && row.attempts > this.maxAttempts,
    };
  }

  /**
   * Locks the pair if it is at the limit and not locked yet. Call it in the transaction that
   * writes the audit line. `null`: the pair is not at the limit any more (a login got through).
   */
  async lock(tx: Prisma.TransactionClient, emailHash: string, ip: string): Promise<ILock | null> {
    const lockedUntil = new Date(Date.now() + this.lockSeconds * 1000);
    const { count } = await tx.loginFailureCounter.updateMany({
      where: { emailHash, ip, lockedUntil: null, attempts: { gte: this.maxAttempts } },
      data: { lockedUntil },
    });
    if (count === 1) {
      return { lockedUntil, isStarter: true };
    }
    const counter = await tx.loginFailureCounter.findUnique({
      where: { emailHash_ip: { emailHash, ip } },
      select: { lockedUntil: true },
    });
    return counter?.lockedUntil ? { lockedUntil: counter.lockedUntil, isStarter: false } : null;
  }

  /** The password was right and the login went through: the pair starts from zero. */
  async reset(tx: Prisma.TransactionClient, emailHash: string, ip: string): Promise<void> {
    await tx.loginFailureCounter.deleteMany({ where: { emailHash, ip } });
  }

  /**
   * Forgets every count and temporary lock of these emails, at every IP address (FIN-01 QT-05 h):
   * call it in the transaction that locks or unlocks the account, issues a temporary password or
   * changes the email, and `LoginFailureWindowService.forget` once that is saved.
   */
  async clear(tx: Prisma.TransactionClient, emails: string[]): Promise<void> {
    await tx.loginFailureCounter.deleteMany({
      where: { emailHash: { in: emails.map((email) => LoginAttemptsService.hashEmail(email)) } },
    });
  }

  /** QT-49a a: removes the login attempts recorded before `before`, with the span they covered. */
  async removeAttemptsBefore(
    before: Date,
  ): Promise<{ count: number; from: Date | null; to: Date | null }> {
    const where = { attemptedAt: { lt: before } };
    const span = await this.prisma.loginAttempt.aggregate({
      where,
      _min: { attemptedAt: true },
      _max: { attemptedAt: true },
    });
    const { count } = await this.prisma.loginAttempt.deleteMany({ where });
    return { count, from: span._min.attemptedAt, to: span._max.attemptedAt };
  }

  /**
   * Removes the counts of pairs that are not locked and failed for the last time before `before`:
   * an email typed once, made up or mistyped, would otherwise stay for good (QT-49a). Answers how
   * many went.
   */
  async removeStale(before: Date): Promise<number> {
    const { count } = await this.prisma.loginFailureCounter.deleteMany({
      where: {
        updatedAt: { lt: before },
        OR: [{ lockedUntil: null }, { lockedUntil: { lt: new Date() } }],
      },
    });
    return count;
  }

  /**
   * Removes the temporary locks of an email at every IP address, and its counts with them, in one
   * statement that deletes nothing unless a pair is locked now. Answers the locks that were
   * running; empty: the email was not locked and nothing changed. As after `clear`, the caller then
   * calls `LoginFailureWindowService.forget`.
   */
  async removeLocks(tx: Prisma.TransactionClient, email: string): Promise<IRemovedLock[]> {
    const emailHash = LoginAttemptsService.hashEmail(email);
    const removed = await tx.$queryRaw<{ ip: string; lockedUntil: Date | null }[]>`
      DELETE FROM "login_failure_counters" AS c
      WHERE c."emailHash" = ${emailHash}
        AND EXISTS (
          SELECT 1 FROM "login_failure_counters" AS l
          WHERE l."emailHash" = ${emailHash} AND l."lockedUntil" > timezone('UTC', now())
        )
      RETURNING host(c."ip") AS "ip", c."lockedUntil"`;
    const now = Date.now();
    return removed.flatMap(({ ip, lockedUntil }) =>
      lockedUntil && lockedUntil.getTime() > now ? [{ ip, lockedUntil }] : [],
    );
  }

  /**
   * The pairs of this email and an IP address that are locked now, the one ending first on top:
   * while there is one, the account shows "Tạm khóa". The row keeps the end of a lock; its start
   * is that minus the length every lock has. `client`: the transaction whose decision rests on it.
   */
  async findLocks(
    email: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<IRunningLock[]> {
    const counters = await client.loginFailureCounter.findMany({
      where: { emailHash: LoginAttemptsService.hashEmail(email), lockedUntil: { gt: new Date() } },
      orderBy: [{ lockedUntil: 'asc' }, { ip: 'asc' }],
      select: { ip: true, lockedUntil: true, attempts: true },
    });
    return counters.flatMap(({ ip, lockedUntil, attempts }) =>
      lockedUntil
        ? [
            {
              ip,
              lockedUntil,
              lockedAt: new Date(lockedUntil.getTime() - this.lockSeconds * 1000),
              // Tries sent together are counted past the limit, but only that many were checked.
              failedAttempts: Math.min(attempts, this.maxAttempts),
            },
          ]
        : [],
    );
  }

  /** The password was right but the login is refused for another reason: not a wrong try. */
  async giveBack(emailHash: string, ip: string): Promise<void> {
    await this.prisma.loginFailureCounter.updateMany({
      where: { emailHash, ip, lockedUntil: null, attempts: { gt: 0 } },
      data: { attempts: { decrement: 1 } },
    });
  }

  async record(
    attempt: ILoginAttemptRecord,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<void> {
    const { failureReason, ...rest } = attempt;
    await client.loginAttempt.create({
      data: {
        ...rest,
        failureReason,
        result: failureReason === null ? LoginResult.SUCCESS : LoginResult.FAILED,
      },
    });
  }
}
