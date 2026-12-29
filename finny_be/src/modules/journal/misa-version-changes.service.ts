import { EAuditAction, EAuditObjectType, EMisaEntryAction, IMisaEntryRead } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PermissionsService } from '../access-control/permissions.service';
import { AuditLogService, ILastChange } from '../audit-log/audit-log.service';
import { describeChangeActor } from '../audit-log/change-actor';
import { TMisaSavedRow } from './misa-version-content';
import { readMisaStep } from './misa-version-log';
import { misaVersionErrors } from './misa-version.errors';
import {
  composeMisaActions,
  isInMisaVersion,
  isMisaChoiceMade,
  originalChangesOf,
  readMisaMarks,
} from './misa-version.rules';

type TTx = Prisma.TransactionClient;

/** What the caller asks for, on the entry as their page read it. */
export interface IMisaAsk {
  action: EMisaEntryAction;
  read: IMisaEntryRead;
  actorId: string;
}

/** Tells a write to the MISA version that its page is behind, and who got there first. */
@Injectable()
export class MisaVersionChangesService {
  constructor(
    private readonly auditLog: AuditLogService,
    private readonly permissions: PermissionsService,
  ) {}

  /** The entry is as the page read it, and what is asked for is on that page: else a refusal. */
  async assertCurrent(
    tx: TTx,
    entry: TMisaSavedRow,
    entryNumber: string,
    ask: IMisaAsk,
  ): Promise<void> {
    const { misaVersion: row, status } = entry;
    const isEdit = ask.action === EMisaEntryAction.Edit;
    const isPresent = isInMisaVersion(entry, row);
    // UC 4.18, 2a. One that was edited, then left the version, is a choice made since (UC 4.20).
    if (!isPresent && (isEdit || row === null)) {
      throw misaVersionErrors.notFound(entryNumber);
    }
    const marks = readMisaMarks(entry, row);
    const isOriginalSame = ask.read.originalChanges === originalChangesOf(entry);
    const isVersionSame = ask.read.version === (row?.version ?? 0);
    if (isOriginalSame && isVersionSame) {
      const offered = isPresent
        ? composeMisaActions({ marks, status, canWrite: true, isPayHidden: false })
        : [];
      if (offered.includes(ask.action)) {
        return;
      }
      throw isEdit ? misaVersionErrors.needsReview(entryNumber) : misaVersionErrors.handled();
    }
    const change = await this.findUnseenChange(tx, entry, { isOriginalSame, isVersionSame });
    if (change?.actorId === ask.actorId) {
      throw misaVersionErrors.changedByYou(entryNumber, change.occurredAt);
    }
    // `null` when the original is what changed last.
    const step =
      change?.objectType === EAuditObjectType.MisaVersionEntry ? readMisaStep(change.after) : null;
    if (isMisaChoiceMade(ask.action, marks, step)) {
      throw misaVersionErrors.handled();
    }
    throw misaVersionErrors.changed(
      entryNumber,
      await describeChangeActor(change, entry.updatedAt, (line) =>
        this.permissions.findRoleOfChange(tx, line),
      ),
    );
  }

  /** The newest change the page has not seen: here, or to the original. */
  private async findUnseenChange(
    tx: TTx,
    { id: objectId, companyId }: Pick<TMisaSavedRow, 'id' | 'companyId'>,
    seen: { isOriginalSame: boolean; isVersionSame: boolean },
  ): Promise<ILastChange | null> {
    const ofVersion = seen.isVersionSame
      ? null
      : await this.auditLog.findLastChange(tx, {
          objectType: EAuditObjectType.MisaVersionEntry,
          objectId,
          companyId,
          actions: [EAuditAction.Update],
        });
    const ofOriginal = seen.isOriginalSame
      ? null
      : await this.auditLog.findLastChange(tx, {
          objectType: EAuditObjectType.JournalEntry,
          objectId,
          companyId,
          actions: [EAuditAction.AmendPosted, EAuditAction.Cancel],
        });
    if (ofVersion === null || ofOriginal === null) {
      return ofVersion ?? ofOriginal;
    }
    return ofVersion.seq > ofOriginal.seq ? ofVersion : ofOriginal;
  }
}
