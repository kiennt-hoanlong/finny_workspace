import { EAuditAction, EAuditObjectType, ECompanyRole, EJournalEntryStatus } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { PermissionsService } from '../access-control/permissions.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { describeChangeActor } from '../audit-log/change-actor';
import { journalEntryErrors } from './journal-entry.errors';

type TTx = Prisma.TransactionClient;

/** What changes an entry, as its own line of the log names it. */
const CHANGES: readonly EAuditAction[] = [
  EAuditAction.Create,
  EAuditAction.Update,
  EAuditAction.Post,
  EAuditAction.AmendPosted,
  EAuditAction.Cancel,
  EAuditAction.Reverse,
];

/** Who deleted a draft, and how that is told to whoever still has it open. */
export interface IDraftRemoval {
  actorId: string | null;
  refusal: AppException;
}

/** An entry as the correction that asks finds it, under its lock when it writes. */
export interface ICorrectedEntry {
  id: string;
  status: EJournalEntryStatus;
  version: number;
}

/**
 * An entry someone changed since the page read it: a draft is neither saved nor deleted over what
 * they did (UC 4.2), and an entry in the books is not corrected, which is told before anything else
 * that would refuse the correction (UC 4.5 4b).
 */
@Injectable()
export class JournalEntryChangesService {
  constructor(
    private readonly auditLog: AuditLogService,
    private readonly permissions: PermissionsService,
  ) {}

  /**
   * A reversed or cancelled entry is refused at any version: whoever asks to correct it read it
   * before it became so (BA-Q-100). A draft passes: that it is not posted says enough.
   */
  async assertUnchanged(
    tx: TTx,
    entry: ICorrectedEntry,
    readVersion: number,
    actorId: string,
  ): Promise<void> {
    const { status, version } = entry;
    const isAsRead = status === EJournalEntryStatus.Posted && version === readVersion;
    if (status !== EJournalEntryStatus.Draft && !isAsRead) {
      throw await this.describeChange(tx, entry.id, actorId);
    }
  }

  /**
   * Who changed the entry last and when: another (MSG-CHUNG-02) or the caller (MSG-CHUNG-03). A
   * draft has no number to be named by, unless what they did was to post it.
   */
  async describeChange(tx: TTx, id: string, actorId: string): Promise<AppException> {
    const entry = await tx.journalEntry.findUnique({
      where: { id },
      select: {
        companyId: true,
        entryNumber: true,
        updatedAt: true,
        updatedBy: { select: { id: true, name: true } },
      },
    });
    if (entry === null) {
      // A draft deleted since the caller found it changed.
      return journalEntryErrors.notFound();
    }
    const { companyId, entryNumber, updatedAt, updatedBy } = entry;
    const number = entryNumber ?? '';
    if (updatedBy.id === actorId) {
      return journalEntryErrors.changedByYou([number, updatedAt.toISOString()]);
    }
    const role = await this.findRoleOfChange(tx, { id, companyId, updatedAt });
    return journalEntryErrors.changed([
      number,
      updatedBy.name,
      role ?? '',
      updatedAt.toISOString(),
    ]);
  }

  /**
   * Who deleted a draft that is not there, and when (MSG-CHUNG-10); `null` when the log saw no one
   * do it at the company, where there is then no such entry.
   */
  async findRemoval(tx: TTx, id: string, companyId: string): Promise<IDraftRemoval | null> {
    const line = await this.auditLog.findLastChange(tx, {
      objectType: EAuditObjectType.JournalEntry,
      objectId: id,
      companyId,
      actions: [EAuditAction.Delete],
    });
    if (line === null) {
      return null;
    }
    const mentions = await describeChangeActor(line, line.occurredAt, (change) =>
      this.permissions.findRoleOfChange(tx, change),
    );
    return { actorId: line.actorId, refusal: journalEntryErrors.removed(mentions) };
  }

  /**
   * The role the last change was made by. Its line is written after the row it tells of: an older
   * one is of an earlier change, and a file added or taken off since has no line under the entry.
   */
  private async findRoleOfChange(
    tx: TTx,
    { id, companyId, updatedAt }: { id: string; companyId: string; updatedAt: Date },
  ): Promise<ECompanyRole | null> {
    const line = await this.auditLog.findLastChange(tx, {
      objectType: EAuditObjectType.JournalEntry,
      objectId: id,
      companyId,
      actions: CHANGES,
      match: { occurredAt: { gte: updatedAt } },
    });
    return line && this.permissions.findRoleOfChange(tx, line);
  }
}
