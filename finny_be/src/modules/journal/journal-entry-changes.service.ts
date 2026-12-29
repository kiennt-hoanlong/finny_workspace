import { EAuditAction, EAuditObjectType, ECompanyRole, EJournalEntryStatus } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { PermissionsService } from '../access-control/permissions.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { journalEntryErrors } from './journal-entry.errors';

type TTx = Prisma.TransactionClient;

/** What changes an entry of the books, as the log names it. */
const CORRECTIONS: readonly EAuditAction[] = [
  EAuditAction.AmendPosted,
  EAuditAction.Cancel,
  EAuditAction.Reverse,
];

/** An entry as the correction that asks finds it, under its lock when it writes. */
export interface ICorrectedEntry {
  id: string;
  companyId: string;
  status: EJournalEntryStatus;
  entryNumber: string | null;
  version: number;
}

/**
 * UC 4.5 4b: an entry someone amended, cancelled or reversed since the page read it is not
 * corrected, and that is told before anything else that would refuse the correction.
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
      throw await this.describeChange(tx, entry, actorId);
    }
  }

  /** Who changed the entry last and when: another (MSG-CHUNG-02) or the caller (MSG-CHUNG-03). */
  private async describeChange(
    tx: TTx,
    { id, companyId, entryNumber }: ICorrectedEntry,
    actorId: string,
  ): Promise<AppException> {
    const { updatedAt, updatedBy } = await tx.journalEntry.findUniqueOrThrow({
      where: { id },
      select: { updatedAt: true, updatedBy: { select: { id: true, name: true } } },
    });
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
   * The role the last correction was made by. Its line is written after the row it tells of: an older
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
      actions: CORRECTIONS,
      match: { occurredAt: { gte: updatedAt } },
    });
    return line && this.permissions.findRoleOfChange(tx, line);
  }
}
