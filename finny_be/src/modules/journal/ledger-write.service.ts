import { EApiErrorCode } from '@finny/shared';
import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import {
  isLockTimeout,
  isSerializationFailure,
  isTransactionTimeout,
} from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import { pauseBeforeRetry } from '../../database/retry';
import { AuditLogService, IAuditEntry } from '../audit-log/audit-log.service';
import { NotificationsService } from '../notifications/notifications.service';

const MAX_ATTEMPTS = 3;
/** How long one statement waits for a row another transaction holds. */
const LOCK_TIMEOUT_MS = 5_000;
/** One entry. */
const DEFAULT_TIMEOUT_MS = 15_000;
/** A whole payroll import, or the balances of a company made again. */
export const LEDGER_BATCH_TIMEOUT_MS = 120_000;

export interface ILedgerWriteOptions {
  audit: IAuditContext;
  timeoutMs?: number;
  /**
   * `false`: the work does not hold the books of the company, only the entries it locks itself.
   * For a write that moves no amount and gives no number, such as the indicator of a cash line
   * (data-design 5.7): it waits for no posting of another entry. Default `true`.
   */
  holdBooks?: boolean;
}

/** What the work leaves behind for `run` to finish. */
export interface ILedgerWriteOutcome<TResult> {
  result: TResult;
  /** One per record changed. Written last, since it locks the log for everyone. */
  auditEntries: IAuditEntry[];
  /** The notices recorded with `tx`, sent once the transaction is committed. */
  noticeIds?: string[];
}

type TLedgerWork<TResult> = (tx: Prisma.TransactionClient) => Promise<ILedgerWriteOutcome<TResult>>;

export const ledgerBusy = (): AppException =>
  new AppException(
    HttpStatus.CONFLICT,
    EApiErrorCode.LedgerBusy,
    'Another write to the books of this company is taking too long; nothing was saved',
  );

/**
 * The one way to change the books of a company (D-01): posting, amending, cancelling, reversing,
 * making the balances again. Entry numbers without a gap, running balances and "not reversed yet"
 * all need that nobody writes in between, so the writes of one company go one at a time. Two
 * companies do not wait for each other. Drafts are not in the books and do not come through here.
 */
@Injectable()
export class LedgerWriteService {
  private readonly logger = new Logger(LedgerWriteService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLog: AuditLogService,
    private readonly notifications: NotificationsService,
  ) {}

  /**
   * Runs `work` in one transaction that holds the books of the company (unless `holdBooks` is
   * `false`). `work` may run again when the database breaks a deadlock: it uses only `tx` and does
   * nothing a rollback cannot undo.
   *
   * It locks in the order every module follows, so that two transactions never wait for each
   * other: the books (done here), the entries by id, the periods by date, the accounts, fund
   * sources and numbering rules by id, the number sequences, and the audit log last (done here).
   * The sample entry of an entry is held FOR KEY SHARE before or after its period, accounts and fund
   * sources: work that locks a sample entry for update must not lock any of these too.
   *
   * A unique index that refuses a row leaves the transaction unusable: catch it around `run`.
   */
  async run<TResult>(
    companyId: string,
    options: ILedgerWriteOptions,
    work: TLedgerWork<TResult>,
  ): Promise<TResult> {
    const { result, noticeIds } = await this.runWithRetry(companyId, options, work);
    this.notifications.dispatchAll(noticeIds ?? []);
    return result;
  }

  /**
   * Data-design 5.0: the first statement that touches entries holds their rows FOR UPDATE, in id
   * order (D-01), before any of their lines is read. Run it inside `run`, right after the books.
   * Answers the ids of the company that were found: an entry of another company is neither locked
   * nor answered.
   */
  async lockEntries(
    tx: Prisma.TransactionClient,
    companyId: string,
    entryIds: readonly string[],
  ): Promise<string[]> {
    if (entryIds.length === 0) {
      return [];
    }
    const rows = await tx.$queryRaw<{ id: string }[]>`
      SELECT "id" FROM "journal_entries"
      WHERE "companyId" = ${companyId} AND "id" IN (${Prisma.join([...entryIds])})
      ORDER BY "id"
      FOR UPDATE`;
    return rows.map(({ id }) => id);
  }

  /**
   * Of two files of entries made into drafts at once in a company, the second waits here, then finds
   * the numbers the first one took (UC 4.17, 2k). A lock of its own: a posting does not wait for the
   * drafts of 10,000 rows, as it would behind the books. Taken before any entry.
   */
  async lockEntryImports(tx: Prisma.TransactionClient, companyId: string): Promise<void> {
    const key = `entry-imports:${companyId}`;
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`;
  }

  private async runWithRetry<TResult>(
    companyId: string,
    options: ILedgerWriteOptions,
    work: TLedgerWork<TResult>,
  ): Promise<ILedgerWriteOutcome<TResult>> {
    for (let attempt = 1; ; attempt += 1) {
      try {
        return await this.runOnce(companyId, options, work);
      } catch (error) {
        const isDeadlock = isSerializationFailure(error);
        if (isDeadlock && attempt < MAX_ATTEMPTS) {
          await pauseBeforeRetry(attempt);
          continue;
        }
        if (isDeadlock || isLockTimeout(error) || isTransactionTimeout(error)) {
          this.logger.warn(`Books of company ${companyId} busy after ${attempt} attempt(s)`);
          throw ledgerBusy();
        }
        throw error;
      }
    }
  }

  private runOnce<TResult>(
    companyId: string,
    { audit, timeoutMs = DEFAULT_TIMEOUT_MS, holdBooks = true }: ILedgerWriteOptions,
    work: TLedgerWork<TResult>,
  ): Promise<ILedgerWriteOutcome<TResult>> {
    return this.prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw`SELECT set_config('lock_timeout', ${String(LOCK_TIMEOUT_MS)}, true)`;
        if (holdBooks) {
          await this.lockBooks(tx, companyId);
        }
        const outcome = await work(tx);
        // The checks left to the end of the transaction (debits equal credits) run now, while their
        // refusal can still be answered, and before the log is locked.
        await tx.$executeRaw`SET CONSTRAINTS ALL IMMEDIATE`;
        await this.auditLog.record(tx, audit, outcome.auditEntries);
        return outcome;
      },
      // Each statement sees what the write before it committed: the lock is what keeps order.
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted, timeout: timeoutMs },
    );
  }

  /**
   * The row is added first when there is none: a company made after the migration, and a row that is
   * not there cannot be locked. NO KEY UPDATE, so that rows pointing to the company go on.
   */
  private async lockBooks(tx: Prisma.TransactionClient, companyId: string): Promise<void> {
    await tx.$executeRaw`
      INSERT INTO "ledger_states" ("companyId", "updatedAt")
      VALUES (${companyId}, ${new Date()})
      ON CONFLICT DO NOTHING`;
    await tx.$queryRaw`
      SELECT "companyId" FROM "ledger_states"
      WHERE "companyId" = ${companyId}
      FOR NO KEY UPDATE`;
  }
}
