import { EAuditAction, EAuditModule, EAuditObjectType, IEntryImportPosting } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { PermissionsService } from '../access-control/permissions.service';
import { AuditLogService, IAuditEntry } from '../audit-log/audit-log.service';
import { describeChangeActor } from '../audit-log/change-actor';
import { valuesOf } from '../audit-log/record-history.rules';
import { readLoggedPosting } from './entry-import-posting.rules';
import { entryImportErrors } from './entry-import.errors';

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
}

/**
 * The row of an import, held while its entries are acted on together. Where the import stands is told
 * by its entries (`findEntryImportStatus`): the row only says who posted them last and who cancelled
 * it, and its version goes up each time.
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
