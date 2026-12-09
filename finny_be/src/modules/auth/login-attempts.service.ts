import { createHash } from 'node:crypto';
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
  failureReason: LoginFailureReason | null;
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
