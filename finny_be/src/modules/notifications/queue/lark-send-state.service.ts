import { ENoticeReason, TNoticeGeneralReason } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service';

export interface ISendState {
  pausedSince: Date | null;
  pauseReason: TNoticeGeneralReason | null;
}

interface IStateRow extends ISendState {
  wasPaused: boolean;
}

const STATE_ID = 1;

/**
 * FIN-04 "Tạm dừng gửi khi Lark lỗi chung": whether sending is paused, since when and why. One
 * row, changed only by single statements, so that senders that finish together agree on it.
 */
@Injectable()
export class LarkSendStateService {
  constructor(private readonly prisma: PrismaService) {}

  async read(tx: Prisma.TransactionClient = this.prisma): Promise<ISendState> {
    const row = await tx.larkSendState.findUniqueOrThrow({
      where: { id: STATE_ID },
      select: { pausedSince: true, pauseReason: true },
    });
    return { pausedSince: row.pausedSince, pauseReason: row.pauseReason as TNoticeGeneralReason };
  }

  /**
   * Lark answered a send, with a yes or with a refusal of that notice alone: it works. Answers
   * the reason sending was paused for, `null` when it was not.
   */
  async recordAnswer(now: Date): Promise<TNoticeGeneralReason | null> {
    const rows = await this.prisma.$queryRaw<{ pauseReason: TNoticeGeneralReason | null }[]>`
      UPDATE "lark_send_state" AS s
      SET "consecutiveFailures" = 0, "pausedSince" = NULL, "pauseReason" = NULL,
          "lastProbeAt" = NULL, "updatedAt" = ${now}
      FROM (SELECT "pauseReason" FROM "lark_send_state" WHERE "id" = ${STATE_ID} FOR UPDATE) AS old
      WHERE s."id" = ${STATE_ID}
        -- Nothing to write while all is well: the row then changes only when Lark fails.
        AND (s."consecutiveFailures" <> 0 OR s."pausedSince" IS NOT NULL)
      RETURNING old."pauseReason"`;
    return rows[0]?.pauseReason ?? null;
  }

  /**
   * A send reached nobody (no connection, or no answer). After `limit` of them in a row sending
   * pauses: "Lark không phản hồi". Answers the state after it, with whether this one paused it.
   */
  async recordNoAnswer(now: Date, limit: number): Promise<ISendState & { hasJustPaused: boolean }> {
    const rows = await this.prisma.$queryRaw<IStateRow[]>`
      UPDATE "lark_send_state" AS s
      SET "consecutiveFailures" = s."consecutiveFailures" + 1,
          "pausedSince" = CASE WHEN s."pausedSince" IS NULL AND s."consecutiveFailures" + 1 >= ${limit}
                               THEN ${now} ELSE s."pausedSince" END,
          "pauseReason" = CASE WHEN s."pausedSince" IS NULL AND s."consecutiveFailures" + 1 >= ${limit}
                               THEN ${ENoticeReason.LarkSilent} ELSE s."pauseReason" END,
          "updatedAt" = ${now}
      FROM (SELECT "pausedSince" FROM "lark_send_state" WHERE "id" = ${STATE_ID} FOR UPDATE) AS old
      WHERE s."id" = ${STATE_ID}
      RETURNING s."pausedSince", s."pauseReason", old."pausedSince" IS NOT NULL AS "wasPaused"`;
    const [row] = rows;
    if (!row) {
      throw new Error('The row of lark_send_state is missing');
    }
    const { pausedSince, pauseReason, wasPaused } = row;
    return { pausedSince, pauseReason, hasJustPaused: pausedSince !== null && !wasPaused };
  }

  /**
   * Lark refuses everything (wrong key, missing permission, not set up): sending pauses at once.
   * A pause already running keeps its start and takes the reason now known.
   */
  async pause(reason: TNoticeGeneralReason, now: Date): Promise<void> {
    await this.prisma.$executeRaw`
      UPDATE "lark_send_state"
      SET "pausedSince" = COALESCE("pausedSince", ${now}), "pauseReason" = ${reason},
          "updatedAt" = ${now}
      WHERE "id" = ${STATE_ID}`;
  }

  /** Ends a pause that no send ended: nothing waits for Lark any more. */
  async resume(now: Date): Promise<void> {
    await this.recordAnswer(now);
  }

  /** While paused, one try every `probeMs`: answers whether this caller makes the next one. */
  async claimProbe(now: Date, probeMs: number): Promise<boolean> {
    const lastBefore = new Date(now.getTime() - probeMs);
    const { count } = await this.prisma.larkSendState.updateMany({
      where: {
        id: STATE_ID,
        pausedSince: { not: null },
        OR: [{ lastProbeAt: null }, { lastProbeAt: { lte: lastBefore } }],
      },
      data: { lastProbeAt: now },
    });
    return count > 0;
  }
}
