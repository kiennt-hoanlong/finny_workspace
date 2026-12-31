import {
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EAuditRejectionReason,
} from '@finny/shared';
import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PiiCipherService } from '../../common/crypto/pii-cipher.service';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { isLockTimeout, isSerializationFailure } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import {
  computeAuditHash,
  IAuditLine,
  IAuditLineContent,
  isSessionAction,
  prepareAuditValues,
  shapeAuditValues,
} from './audit-log.rules';
import { findSubjectLabel } from './audit-subject.lookup';

/** One record a change touched. */
export interface IAuditEntry {
  action: EAuditAction;
  objectType: EAuditObjectType;
  module?: EAuditModule | null;
  objectId?: string | null;
  /** The company the data belongs to; `null` for data shared by every company. */
  companyId: string | null;
  /** For a change to a user account: the companies that user held a role in just before. */
  relatedCompanyIds?: string[];
  /** The record before and after, under its technical field names. Secrets are dropped here. */
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
}

/** An attempt that was refused for one of the reasons of FIN-01 QT-34 h. */
export interface IAuditRejection {
  /** The route or screen that was asked for. */
  path: string;
  /** What the caller tried to do, in a few words. */
  attempted: string;
  reason: EAuditRejectionReason;
  module?: EAuditModule | null;
  /** The record that was protected, when the attempt was about one. */
  objectType?: EAuditObjectType;
  objectId?: string | null;
  /** The company of that record; the company the caller works in when left out. */
  companyId?: string | null;
  /** For a caller who works in no company: those whose monthly report tells of it (QT-46.3 b). */
  relatedCompanyIds?: string[];
}

/**
 * What is asked of the log about one record of a company, or of the group (`null`); `undefined`
 * asks for its lines whichever company they name, for a record that moves between the two.
 */
export interface ILastChangeQuery {
  objectType: EAuditObjectType;
  objectId: string;
  companyId: string | null | undefined;
  actions: readonly EAuditAction[];
  /** What else the line must hold, when the lines of `objectId` tell of several records. */
  match?: Prisma.AuditLogWhereInput;
}

/** The newest line about a record: who wrote it, when, and the values it replaced. */
export interface ILastChange {
  seq: number;
  occurredAt: Date;
  actorId: string | null;
  actorName: string | null;
  action: string;
  module: string | null;
  objectType: string;
  objectId: string | null;
  before: Prisma.JsonValue | null;
  after: Prisma.JsonValue | null;
  companyId: string | null;
  traceId: string | null;
}

const ACTIONS: ReadonlySet<string> = new Set(Object.values(EAuditAction));
const OBJECT_TYPES: ReadonlySet<string> = new Set(Object.values(EAuditObjectType));
const HEAD_ID = 1;

/** A programming error: the transaction it is thrown in rolls back, change included. */
const assertKnown = (entry: IAuditEntry): void => {
  if (!ACTIONS.has(entry.action)) {
    throw new Error(`Audit log: "${String(entry.action)}" is not a known action`);
  }
  if (!OBJECT_TYPES.has(entry.objectType)) {
    throw new Error(`Audit log: "${String(entry.objectType)}" is not a known kind of record`);
  }
};

/** What a failed write was, without its message: a Prisma message can quote the values. */
const describeFailure = (error: unknown): string => {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    return `${error.name} ${error.code}`;
  }
  return error instanceof Error ? error.name : typeof error;
};

/**
 * The audit log: the only code that writes `audit_logs`.
 *
 * `record` takes the transaction of the change it records, so the change and its lines are saved
 * together or not at all (FIN-21 QT-03): there is no way to write a line outside one. Inside
 * `prisma.serializable` it is safe to retry, since it only reads and writes through `tx`.
 */
@Injectable()
export class AuditLogService {
  private readonly logger = new Logger(AuditLogService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly cipher: PiiCipherService,
  ) {}

  /**
   * Writes one line per entry, numbered without gaps and chained by hash (FIN-21 QT-33). Taking
   * the next numbers locks the single row of `audit_log_head` until the transaction ends, so
   * writers go one at a time; a rollback gives the numbers back.
   */
  async record(
    tx: Prisma.TransactionClient,
    context: IAuditContext,
    entries: IAuditEntry | IAuditEntry[],
  ): Promise<void> {
    const list = Array.isArray(entries) ? entries : [entries];
    if (list.length === 0) {
      return;
    }
    list.forEach(assertKnown);
    try {
      await this.writeLines(tx, context, list);
    } catch (error) {
      // A collision is not a failure of the log: `prisma.serializable` runs the transaction again,
      // and `LedgerWriteService`, the one caller that limits its waits, says the books are busy.
      if (isSerializationFailure(error) || isLockTimeout(error)) {
        throw error;
      }
      this.logger.error(`Audit line not written: ${describeFailure(error)}`);
      throw new AppException(
        HttpStatus.INTERNAL_SERVER_ERROR,
        EApiErrorCode.AuditLogWriteFailed,
        'The audit line could not be written; the change was not saved',
      );
    }
  }

  /**
   * The newest line of one of `actions` about a record of the company, read through the
   * transaction that is about to refuse a stale save: it names who changed or deleted the record.
   */
  async findLastChange(
    tx: Prisma.TransactionClient,
    { objectType, objectId, companyId, actions, match }: ILastChangeQuery,
  ): Promise<ILastChange | null> {
    const line = await tx.auditLog.findFirst({
      where: { ...match, objectType, objectId, companyId, action: { in: [...actions] } },
      orderBy: { seq: 'desc' },
      select: {
        seq: true,
        occurredAt: true,
        actorId: true,
        action: true,
        module: true,
        objectType: true,
        objectId: true,
        before: true,
        after: true,
        companyId: true,
        traceId: true,
        actor: { select: { name: true } },
      },
    });
    if (!line) {
      return null;
    }
    const { actor, ...change } = line;
    return { ...change, actorName: actor?.name ?? null };
  }

  /**
   * When a record last took `status`, as its lines "Sửa" logged it: the day a company became
   * active again (FIN-02 QT-86 b, QT-87 e). `null` when it never did.
   */
  async findLastStatusChange(
    client: Prisma.TransactionClient,
    {
      objectType,
      objectId,
      status,
    }: { objectType: EAuditObjectType; objectId: string; status: string },
  ): Promise<Date | null> {
    const line = await client.auditLog.findFirst({
      where: {
        objectType,
        objectId,
        action: EAuditAction.Update,
        after: { path: ['status'], equals: status },
      },
      orderBy: { seq: 'desc' },
      select: { occurredAt: true },
    });
    return line?.occurredAt ?? null;
  }

  /**
   * QT-49, QT-49b: removes the oldest lines, in one unbroken run from the start of the chain, up to
   * the first line not past `before`; then logs the removal with the number and hash of the last
   * line removed, from which the lines left are checked. The database refuses any other removal:
   * this one sets the flag its trigger allows for this transaction only. Answers how many went.
   */
  async purgeBefore(
    tx: Prisma.TransactionClient,
    context: IAuditContext,
    before: Date,
  ): Promise<number> {
    const firstKept = await tx.auditLog.findFirst({
      where: { occurredAt: { gte: before } },
      orderBy: { seq: 'asc' },
      select: { seq: true },
    });
    const range: Prisma.AuditLogWhereInput = firstKept ? { seq: { lt: firstKept.seq } } : {};
    const [last, first] = await Promise.all([
      tx.auditLog.findFirst({
        where: range,
        orderBy: { seq: 'desc' },
        select: { seq: true, hash: true, occurredAt: true },
      }),
      tx.auditLog.findFirst({
        where: range,
        orderBy: { seq: 'asc' },
        select: { occurredAt: true },
      }),
    ]);
    if (!last || !first) {
      return 0;
    }
    await tx.$executeRaw`SELECT set_config('finny.audit_retention_purge', 'on', true)`;
    const { count } = await tx.auditLog.deleteMany({ where: { seq: { lte: last.seq } } });
    await tx.$executeRaw`SELECT set_config('finny.audit_retention_purge', 'off', true)`;
    await this.record(tx, context, {
      action: EAuditAction.RetentionPurge,
      // The kind of data removed (FIN-21, table 4.1 row 6): lines of the log itself.
      objectType: EAuditObjectType.AuditLog,
      companyId: null,
      after: {
        table: 'audit_logs',
        count,
        from: first.occurredAt.toISOString(),
        to: last.occurredAt.toISOString(),
        lastDeletedSeq: last.seq,
        lastDeletedHash: last.hash,
      },
    });
    return count;
  }

  private async writeLines(
    tx: Prisma.TransactionClient,
    context: IAuditContext,
    list: IAuditEntry[],
  ): Promise<void> {
    // Read before the head row is locked: every writer of the system waits behind that lock.
    const labels: (string | null)[] = [];
    for (const entry of list) {
      // A login or a logout is about no record, whatever the caller passed: it has no label.
      labels.push(isSessionAction(entry.action) ? null : await findSubjectLabel(tx, entry));
    }
    const head = await tx.auditLogHead.update({
      where: { id: HEAD_ID },
      data: { lastSeq: { increment: list.length } },
      select: { lastSeq: true, lastHash: true },
    });
    const firstSeq = head.lastSeq - list.length + 1;
    const occurredAt = new Date();

    let lastHash = head.lastHash;
    const lines = list.map((entry, index): IAuditLine => {
      const content = this.composeLine(entry, context, firstSeq + index, occurredAt);
      lastHash = computeAuditHash(content, lastHash);
      return { ...content, hash: lastHash };
    });

    await tx.auditLog.createMany({
      data: lines.map((line, index) => ({
        ...line,
        // Outside the hash: the lines written before this column keep theirs.
        objectLabel: labels[index] ?? null,
        before: line.before ?? Prisma.DbNull,
        after: line.after ?? Prisma.DbNull,
      })),
    });
    await tx.auditLogHead.update({ where: { id: HEAD_ID }, data: { lastHash } });
  }

  /**
   * Logs an attempt that was refused. No data changed, so there is no transaction to join: this
   * opens its own. Call it before throwing the error that answers the caller, and never from inside
   * a transaction: one that already wrote a line holds the lock this needs and would wait for
   * itself, and a `prisma.serializable` callback may run several times.
   */
  async recordRejection(context: IAuditContext, rejection: IAuditRejection): Promise<void> {
    const { path, attempted, reason } = rejection;
    await this.prisma.$transaction((tx) =>
      this.record(tx, context, {
        action: EAuditAction.Rejected,
        module: rejection.module ?? null,
        objectType: rejection.objectType ?? EAuditObjectType.Screen,
        objectId: rejection.objectId ?? null,
        companyId: rejection.companyId === undefined ? context.companyId : rejection.companyId,
        relatedCompanyIds: rejection.relatedCompanyIds,
        after: { path, attempted, reason },
      }),
    );
  }

  private composeLine(
    entry: IAuditEntry,
    context: IAuditContext,
    seq: number,
    occurredAt: Date,
  ): IAuditLineContent {
    const encrypt = (plain: string): string => this.cipher.encrypt(plain);
    // A login and a logout are shared data, about no record of any module (FIN-21 QT-04, QT-05,
    // QT-07 and row 24 of the list of actions).
    const isLogin = isSessionAction(entry.action);
    return {
      seq,
      occurredAt,
      companyId: isLogin ? null : entry.companyId,
      relatedCompanyIds: isLogin ? [] : (entry.relatedCompanyIds ?? []),
      actorId: context.actorId,
      runBy: context.runBy,
      action: entry.action,
      module: isLogin ? null : (entry.module ?? null),
      objectType: entry.objectType,
      objectId: isLogin ? null : (entry.objectId ?? null),
      ...shapeAuditValues(
        entry.action,
        prepareAuditValues(entry.before, encrypt),
        prepareAuditValues(entry.after, encrypt),
      ),
      ip: context.ip,
      userAgent: context.userAgent,
      traceId: context.traceId,
      source: context.source,
    };
  }
}
