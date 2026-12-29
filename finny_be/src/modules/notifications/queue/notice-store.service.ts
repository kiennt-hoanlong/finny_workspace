import { randomUUID } from 'node:crypto';
import { ENoticeGroup, ENoticeReason, ENoticeStatus, TNoticeGeneralReason } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma, UserStatus } from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service';
import { HAS_RESIGNED_SQL } from '../../users/active-user';
import { INoticePatch, INoticeProgress } from './notice-send.rules';

/** How long a sender has a notice: longer than the slowest send, with its look-ups. */
const CLAIM_MS = 2 * 60_000;

/** A notice a sender has taken: what it needs to send it and to decide what comes next. */
export interface IClaimedNotice extends INoticeProgress {
  id: string;
  channel: string;
  group: ENoticeGroup;
  recipientUserId: string;
  title: string;
  body: string;
  recordType: string | null;
  larkAccount: string | null;
  sendKey: string;
  sendKeyAccount: string | null;
  /** The value this claim wrote: the notice is the claimer's while it still holds it. */
  claimedUntil: Date;
}

export interface INewQueuedNotice {
  kind: string;
  channel: string;
  group: ENoticeGroup;
  recipientUserId: string;
  recipientName: string;
  sentByRole: string | null;
  companyId: string | null;
  eventKey: string;
  title: string;
  body: string;
  recordType: string | null;
  recordId: string | null;
  recordLabel: string | null;
  larkAccount: string | null;
  sourceNoticeId: string | null;
  now: Date;
  waitingMs: number;
}

const WAITING = [ENoticeStatus.Waiting, ENoticeStatus.Retrying] as const;

const CLAIM_COLUMNS = Prisma.sql`
  "id", "channel", "group", "recipientUserId", "title", "body", "recordType", "larkAccount",
  "sendKey", "sendKeyAccount", "status", "reason", "autoRetries", "firstSilentAt", "deadlineAt",
  "heldSince", "claimedUntil"`;

/** A key Lark takes: at most 50 characters. A UUID has 36. */
export const newSendKey = (): string => randomUUID();

/**
 * The one door to `notices` for whoever sends them. A notice is sent by one sender at a time:
 * every send starts with a claim, one conditional update that a single caller wins, and ends with
 * an update only the holder of that claim can make.
 */
@Injectable()
export class NoticeStoreService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Writes a notice in the transaction of the change it reports. Answers `null` when the same
   * event already has a notice for this person, company, channel and group: the unique index of
   * the table decides, also between two transactions that write at once.
   */
  async create(tx: Prisma.TransactionClient, notice: INewQueuedNotice): Promise<string | null> {
    const { now, waitingMs, companyId, ...data } = notice;
    const id = randomUUID();
    const { count } = await tx.notice.createMany({
      data: [
        {
          ...data,
          id,
          companyId,
          companyKey: companyId ?? '',
          status: ENoticeStatus.Waiting,
          sendKey: newSendKey(),
          nextAttemptAt: now,
          deadlineAt: new Date(now.getTime() + waitingMs),
          createdAt: now,
        },
      ],
      skipDuplicates: true,
    });
    return count === 0 ? null : id;
  }

  /**
   * Takes the oldest notice due. `isProbe`: the oldest one waiting whatever time it was given,
   * for the one try a minute made while sending is paused.
   */
  async claimNext(now: Date, isProbe: boolean): Promise<IClaimedNotice | null> {
    const until = new Date(now.getTime() + CLAIM_MS);
    const due = isProbe ? Prisma.empty : Prisma.sql`AND "nextAttemptAt" <= ${now}`;
    const rows = await this.prisma.$queryRaw<IClaimedNotice[]>`
      UPDATE "notices" SET "claimedUntil" = ${until}, "updatedAt" = ${now}
      WHERE "id" = (
        SELECT "id" FROM "notices"
        WHERE "status" IN (${Prisma.join(WAITING)})
          AND "heldSince" IS NULL
          AND "nextAttemptAt" IS NOT NULL
          ${due}
          AND ("claimedUntil" IS NULL OR "claimedUntil" < ${now})
        ORDER BY "createdAt", "id"
        LIMIT 1
        FOR UPDATE SKIP LOCKED
      )
      RETURNING ${CLAIM_COLUMNS}`;
    return rows[0] ?? null;
  }

  /**
   * Takes a failed notice for a press of "Gửi lại": `null` when it is no longer failed, or someone
   * else is sending it. Its 24 hours start again, and the 55 minutes count from this send.
   */
  async claimFailed(id: string, now: Date, waitingMs: number): Promise<IClaimedNotice | null> {
    const until = new Date(now.getTime() + CLAIM_MS);
    const deadlineAt = new Date(now.getTime() + waitingMs);
    const rows = await this.prisma.$queryRaw<IClaimedNotice[]>`
      UPDATE "notices"
      SET "claimedUntil" = ${until}, "deadlineAt" = ${deadlineAt}, "firstSilentAt" = NULL,
          "updatedAt" = ${now}
      WHERE "id" = ${id}
        AND "status" = ${ENoticeStatus.Failed}
        AND ("claimedUntil" IS NULL OR "claimedUntil" < ${now})
      RETURNING ${CLAIM_COLUMNS}`;
    return rows[0] ?? null;
  }

  /** A notice sent to another place takes another key: Lark posts a key once. */
  async changeSendKey(notice: IClaimedNotice, address: string): Promise<string> {
    const sendKey = notice.sendKeyAccount === null ? notice.sendKey : newSendKey();
    await this.prisma.notice.updateMany({
      where: { id: notice.id, claimedUntil: notice.claimedUntil },
      data: { sendKey, sendKeyAccount: address },
    });
    return sendKey;
  }

  /** Writes how the send ended and gives the notice back. `false`: the claim was lost meanwhile. */
  async finish(notice: IClaimedNotice, patch: INoticePatch): Promise<boolean> {
    const { count } = await this.prisma.notice.updateMany({
      where: { id: notice.id, claimedUntil: notice.claimedUntil },
      data: { ...patch, claimedUntil: null },
    });
    return count > 0;
  }

  /** Whether a notice still waits to be sent, held ones aside. */
  async hasWaiting(): Promise<boolean> {
    const found = await this.prisma.notice.findFirst({
      where: { status: { in: [...WAITING] }, heldSince: null },
      select: { id: true },
    });
    return found !== null;
  }

  /**
   * "Tin đang chờ": while sending is paused a waiting notice says why, except one Lark left
   * unanswered, which keeps saying that. Called at the pause and on every pass during it, so a
   * notice written meanwhile says so too; writing one reads nothing of the pause, which keeps the
   * transactions of the modules clear of a row the queue changes.
   */
  async markWaitingFor(reason: TNoticeGeneralReason): Promise<void> {
    await this.prisma.notice.updateMany({
      where: { status: { in: [...WAITING] }, heldSince: null, firstSilentAt: null },
      data: { reason },
    });
  }

  /** "Hết tạm dừng": every waiting notice is due at once, the oldest first. */
  async wakeAll(now: Date, pausedFor: readonly TNoticeGeneralReason[]): Promise<void> {
    await this.prisma.notice.updateMany({
      where: { status: { in: [...WAITING] }, heldSince: null },
      data: { nextAttemptAt: now },
    });
    await this.prisma.notice.updateMany({
      where: { status: { in: [...WAITING] }, heldSince: null, reason: { in: [...pausedFor] } },
      data: { reason: null },
    });
  }

  /**
   * "Người nhận đã nghỉ việc hoặc Đã khóa": the notices of someone who resigned everywhere, or
   * has been locked longer than `lockedMs`, are sent no more, failed ones included. Answers the
   * notices that were still waiting: their event may now have nobody left to tell.
   */
  async stopForGone(now: Date, lockedMs: number): Promise<string[]> {
    const lockedBefore = new Date(now.getTime() - lockedMs);
    const rows = await this.prisma.$queryRaw<{ id: string; wasWaiting: boolean }[]>`
      WITH gone AS (
        SELECT n."id", n."status" FROM "notices" AS n
        JOIN "users" AS u ON u."id" = n."recipientUserId"
        WHERE n."status" IN (${ENoticeStatus.Waiting}, ${ENoticeStatus.Retrying}, ${ENoticeStatus.Failed})
          AND (n."claimedUntil" IS NULL OR n."claimedUntil" < ${now})
          AND ((u."status" = ${UserStatus.LOCKED}::"UserStatus" AND u."lockedAt" <= ${lockedBefore})
            OR (${HAS_RESIGNED_SQL}))
        FOR UPDATE OF n SKIP LOCKED
      )
      UPDATE "notices" AS n
      SET "status" = ${ENoticeStatus.Stopped}, "reason" = ${ENoticeReason.RecipientGone},
          "nextAttemptAt" = NULL, "heldSince" = NULL, "updatedAt" = ${now}
      FROM gone WHERE n."id" = gone."id"
      RETURNING n."id", gone."status" <> ${ENoticeStatus.Failed} AS "wasWaiting"`;
    return rows.filter(({ wasWaiting }) => wasWaiting).map(({ id }) => id);
  }

  /** The waiting notices of a locked recipient wait for the unlock. Answers the ones now held. */
  async holdForLocked(now: Date): Promise<string[]> {
    const rows = await this.prisma.$queryRaw<{ id: string }[]>`
      UPDATE "notices" AS n
      SET "heldSince" = COALESCE(u."lockedAt", ${now}), "reason" = ${ENoticeReason.RecipientLocked},
          "nextAttemptAt" = NULL, "updatedAt" = ${now}
      FROM "users" AS u
      WHERE u."id" = n."recipientUserId"
        AND u."status" = ${UserStatus.LOCKED}::"UserStatus"
        AND n."status" IN (${Prisma.join(WAITING)})
        AND n."heldSince" IS NULL
        AND (n."claimedUntil" IS NULL OR n."claimedUntil" < ${now})
      RETURNING n."id"`;
    return rows.map(({ id }) => id);
  }

  /** The held notices whose recipient is no longer locked. */
  async findReleasable(): Promise<(INoticeProgress & { id: string })[]> {
    const rows = await this.prisma.notice.findMany({
      where: {
        status: { in: [...WAITING] },
        heldSince: { not: null },
        recipient: { status: UserStatus.ACTIVE },
      },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        status: true,
        reason: true,
        autoRetries: true,
        firstSilentAt: true,
        deadlineAt: true,
        heldSince: true,
      },
    });
    return rows as (INoticeProgress & { id: string })[];
  }

  /** `false`: the notice is no longer held as it was read. */
  async release(id: string, heldSince: Date | null, patch: INoticePatch): Promise<boolean> {
    const { count } = await this.prisma.notice.updateMany({
      where: { id, heldSince, status: { in: [...WAITING] } },
      data: patch,
    });
    return count > 0;
  }

  /** "Quá 24 giờ": a waiting notice past its deadline fails; nobody is told of each. */
  async failOverdue(now: Date): Promise<void> {
    await this.prisma.$executeRaw`
      UPDATE "notices"
      SET "status" = ${ENoticeStatus.Failed},
          "reason" = CASE WHEN "firstSilentAt" IS NULL THEN ${ENoticeReason.WaitedTooLong}
                          ELSE ${ENoticeReason.DeliveryUnknown} END,
          "nextAttemptAt" = NULL, "updatedAt" = ${now}
      WHERE "status" IN (${Prisma.join(WAITING)})
        AND "heldSince" IS NULL
        AND "deadlineAt" <= ${now}
        AND ("claimedUntil" IS NULL OR "claimedUntil" < ${now})`;
  }

  /**
   * A notice Lark left unanswered longer than `unknownMs` ago fails, also while sending is
   * paused. Answers them: an administrator is told of each.
   */
  async failUnanswered(now: Date, unknownMs: number): Promise<string[]> {
    const silentBefore = new Date(now.getTime() - unknownMs);
    const rows = await this.prisma.$queryRaw<{ id: string }[]>`
      UPDATE "notices"
      SET "status" = ${ENoticeStatus.Failed}, "reason" = ${ENoticeReason.DeliveryUnknown},
          "nextAttemptAt" = NULL, "updatedAt" = ${now}
      WHERE "status" IN (${Prisma.join(WAITING)})
        AND "heldSince" IS NULL
        AND "firstSilentAt" <= ${silentBefore}
        AND ("claimedUntil" IS NULL OR "claimedUntil" < ${now})
      RETURNING "id"`;
    return rows.map(({ id }) => id);
  }

  /**
   * "Hạn lưu": removes the notices written before `before`. Nothing else ever deletes a notice.
   * Answers how many went and the span of when they were written.
   */
  async removeCreatedBefore(
    before: Date,
  ): Promise<{ count: number; from: Date | null; to: Date | null }> {
    return this.prisma.$transaction(async (tx) => {
      const where = { createdAt: { lt: before } };
      const span = await tx.notice.aggregate({
        where,
        _min: { createdAt: true },
        _max: { createdAt: true },
      });
      const { count } = await tx.notice.deleteMany({ where });
      return { count, from: span._min.createdAt, to: span._max.createdAt };
    });
  }
}
