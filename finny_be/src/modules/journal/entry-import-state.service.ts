import {
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EEntryImportStatus,
  EJournalEntryStatus,
  IEntryImportPosting,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { PermissionsService } from '../access-control/permissions.service';
import { AuditLogService, IAuditEntry } from '../audit-log/audit-log.service';
import { describeChangeActor } from '../audit-log/change-actor';
import { valuesOf } from '../audit-log/record-history.rules';
import { ENTRIES_WITH_ROWS_OF } from './entry-import-known';
import { readLoggedPosting } from './entry-import-posting.rules';
import { entryImportErrors } from './entry-import.errors';
import { countImportEntries } from './import-entry-counts';
import { isImportUndone } from './import-state.rules';

type TTx = Prisma.TransactionClient;

/** Who acts on an import, and when: one moment for every column the action writes. */
export interface IEntryImportActor {
  companyId: string;
  actorId: string;
  at: Date;
}

export interface ILockedEntryImport {
  id: string;
  version: number;
  fileName: string;
  lastPostedById: string | null;
  cancelledAt: Date | null;
  cancelledById: string | null;
  cancelReason: string | null;
}

/** What "Hủy lần nhập" did, for the log of the import. */
interface IEntryImportCancellation {
  /** Where the import stood. */
  status: EEntryImportStatus;
  /** `null` when its last draft was deleted, which asks for none. */
  reason: string | null;
  cancelledEntryCount: number;
  deletedDraftCount: number;
  /** The entries its merged rows stay in, by name. */
  keptIn: string[];
}

/**
 * The row of an import, held while its entries are acted on together. Where the import stands is told
 * by its entries (`findEntryImportStatus`): the row only says who posted them last and who cancelled
 * it, by "Hủy lần nhập" or with the last of its entries (1307-q2), and its version goes up each time.
 */
@Injectable()
export class EntryImportStateService {
  constructor(
    private readonly auditLog: AuditLogService,
    private readonly permissions: PermissionsService,
  ) {}

  /**
   * The row FOR UPDATE, before any of its entries is locked, then read: of two people who act on one
   * import, the second waits here and finds what the first one did. `null`: it is not there.
   */
  async find(tx: TTx, companyId: string, id: string): Promise<ILockedEntryImport | null> {
    await tx.$queryRaw`
      SELECT "id" FROM "entry_imports"
      WHERE "id" = ${id} AND "companyId" = ${companyId}
      FOR UPDATE`;
    const row = await tx.entryImport.findFirst({
      where: { id, companyId },
      select: {
        id: true,
        version: true,
        storedFile: { select: { fileName: true } },
        lastPostedById: true,
        cancelledAt: true,
        cancelledById: true,
        cancelReason: true,
      },
    });
    if (row === null) {
      return null;
    }
    const { storedFile, ...rest } = row;
    return { ...rest, fileName: storedFile.fileName };
  }

  /** As `find`, for whoever needs it to be there: one deleted since says who did it, and when. */
  async lock(tx: TTx, companyId: string, id: string): Promise<ILockedEntryImport> {
    const locked = await this.find(tx, companyId, id);
    if (locked === null) {
      const removal = await this.findRemoval(tx, companyId, id);
      throw removal?.refusal ?? entryImportErrors.notFound();
    }
    return locked;
  }

  /** Who deleted an import that is not there (MSG-CHUNG-10); `null` when nobody of the company did. */
  async findRemoval(
    tx: TTx,
    companyId: string,
    id: string,
  ): Promise<{ actorId: string | null; refusal: AppException } | null> {
    const line = await this.auditLog.findLastChange(tx, {
      objectType: EAuditObjectType.EntryImport,
      objectId: id,
      companyId,
      actions: [EAuditAction.Delete],
    });
    if (line === null) {
      return null;
    }
    const { fileName } = valuesOf(line.before);
    const who = await describeChangeActor(line, line.occurredAt, (change) =>
      this.permissions.findRoleOfChange(tx, change),
    );
    const name = typeof fileName === 'string' ? fileName : '';
    return { actorId: line.actorId, refusal: entryImportErrors.removed([name, ...who]) };
  }

  /** "Ghi sổ lần nhập" posted something: whoever read the import before no longer knows it (5c). */
  async markPosted(
    tx: TTx,
    { companyId, actorId, at }: IEntryImportActor,
    { id, version }: Pick<ILockedEntryImport, 'id' | 'version'>,
    posting: IEntryImportPosting,
  ): Promise<IAuditEntry> {
    await tx.entryImport.update({
      where: { id },
      data: { lastPostedById: actorId, lastPostedAt: at, version: { increment: 1 } },
    });
    return {
      action: EAuditAction.Post,
      objectType: EAuditObjectType.EntryImport,
      module: EAuditModule.Fin13,
      objectId: id,
      companyId,
      before: { version },
      after: { entryCount: posting.postedCount, entryNumbers: posting.entryNumbers },
    };
  }

  /** "Hủy lần nhập": the import stays to be read, and its file can be imported again. */
  async cancel(
    tx: TTx,
    { companyId, actorId, at }: IEntryImportActor,
    { id, version }: Pick<ILockedEntryImport, 'id' | 'version'>,
    { status, reason, ...done }: IEntryImportCancellation,
  ): Promise<IAuditEntry> {
    await tx.entryImport.update({
      where: { id },
      data: {
        cancelledById: actorId,
        cancelledAt: at,
        cancelReason: reason,
        version: { increment: 1 },
      },
    });
    return {
      action: EAuditAction.Cancel,
      objectType: EAuditObjectType.EntryImport,
      module: EAuditModule.Fin13,
      objectId: id,
      companyId,
      before: { status, version },
      after: { status: EEntryImportStatus.Cancelled, reason, ...done },
    };
  }

  /** An entry of the import was cancelled on its own, for `reason`. */
  async followCancellation(
    tx: TTx,
    actor: IEntryImportActor,
    { id, reason }: { id: string; reason: string },
  ): Promise<IAuditEntry[]> {
    const held = await this.find(tx, actor.companyId, id);
    if (held === null || !(await this.isUndone(tx, actor.companyId, held))) {
      return [];
    }
    const done = { cancelledEntryCount: 1, deletedDraftCount: 0, keptIn: [] };
    return [
      await this.cancel(tx, actor, held, { status: EEntryImportStatus.Posted, reason, ...done }),
    ];
  }

  /** A draft of the import was deleted on its own; `held` since before it was. */
  async followDeletion(
    tx: TTx,
    actor: IEntryImportActor,
    held: ILockedEntryImport,
  ): Promise<IAuditEntry[]> {
    if (!(await this.isUndone(tx, actor.companyId, held))) {
      return [];
    }
    const status = EEntryImportStatus.PartlyPosted;
    const done = { cancelledEntryCount: 0, deletedDraftCount: 1, keptIn: [] };
    return [await this.cancel(tx, actor, held, { status, reason: null, ...done })];
  }

  /**
   * Whether nothing is left of it. Rows of its file in an entry of another making are, in the books
   * too: "Hủy lần nhập" is there to take them out, and to say where they stay.
   */
  private async isUndone(
    tx: TTx,
    companyId: string,
    { id, cancelledAt }: ILockedEntryImport,
  ): Promise<boolean> {
    if (cancelledAt !== null) {
      return false;
    }
    const counts = await countImportEntries(tx, { companyId, entryImportId: id });
    if (!isImportUndone(counts)) {
      return false;
    }
    const withRows = await tx.journalEntry.count({
      where: {
        companyId,
        status: { not: EJournalEntryStatus.Cancelled },
        ...ENTRIES_WITH_ROWS_OF(id),
      },
    });
    return withRows === 0;
  }

  /** How many entries the cancellation of the import cancelled, as it logged it. */
  async findCancelledCount(db: TTx, companyId: string, id: string): Promise<number> {
    const line = await this.auditLog.findLastChange(db, {
      objectType: EAuditObjectType.EntryImport,
      objectId: id,
      companyId,
      actions: [EAuditAction.Cancel],
    });
    const { cancelledEntryCount } = valuesOf(line?.after);
    return typeof cancelledEntryCount === 'number' ? cancelledEntryCount : 0;
  }

  /** What the last "Ghi sổ lần nhập" posted, as the log has it: its entries may be changed since. */
  async findLastPosting(
    db: TTx,
    companyId: string,
    id: string,
  ): Promise<IEntryImportPosting | null> {
    const line = await this.auditLog.findLastChange(db, {
      objectType: EAuditObjectType.EntryImport,
      objectId: id,
      companyId,
      actions: [EAuditAction.Post],
    });
    return readLoggedPosting(line?.after);
  }
}
