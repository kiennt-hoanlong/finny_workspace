import { EAuditAction, EAuditObjectType, EMisaEntryAction, IMisaEntryRead } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PermissionsService } from '../access-control/permissions.service';
import { AuditLogService, ILastChange } from '../audit-log/audit-log.service';
import { describeChangeActor } from '../audit-log/change-actor';
import { TMisaSavedRow } from './misa-version-content';
import { misaVersionErrors } from './misa-version.errors';
import {
  composeMisaActions,
  isInMisaVersion,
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
    const isOffered =
      isPresent &&
      composeMisaActions({ marks, status, canWrite: true, isPayHidden: false }).includes(
        ask.action,
      );
    const isOriginalSame = ask.read.originalChanges === originalChangesOf(entry);
    const isVersionSame = ask.read.version === (row?.version ?? 0);
    if (isOriginalSame && isVersionSame) {
      if (isOffered) {
        return;
      }
      throw isEdit ? misaVersionErrors.needsReview(entryNumber) : misaVersionErrors.handled();
    }
    const change = await this.findLastChange(tx, entry, { isOriginalSame, isVersionSame });
    if (change?.actorId === ask.actorId) {
      throw misaVersionErrors.changedByYou(entryNumber, change.occurredAt);
    }
    // UC 4.20, 3c: the label is gone, there is nothing left to choose.
    if (!isEdit && !isOffered) {
      throw misaVersionErrors.handled();
    }
    throw misaVersionErrors.changed(
      entryNumber,
      await describeChangeActor(change, entry.updatedAt, (actorId) =>
        this.permissions.findRolesAt(tx, actorId, entry.companyId),
      ),
    );
  }

  /** The later of the changes the page has not seen: here, or to the original. */
  private async findLastChange(
    tx: TTx,
    { id, companyId }: Pick<TMisaSavedRow, 'id' | 'companyId'>,
    seen: { isOriginalSame: boolean; isVersionSame: boolean },
  ): Promise<ILastChange | null> {
    const ofVersion = seen.isVersionSame
      ? null
      : await this.auditLog.findLastChange(tx, {
          objectType: EAuditObjectType.MisaVersionEntry,
          objectId: id,
          companyId,
          actions: [EAuditAction.Update],
        });
    const ofOriginal = seen.isOriginalSame ? null : await this.findLastRevision(tx, id);
    if (ofVersion === null || ofOriginal === null) {
      return ofVersion ?? ofOriginal;
    }
    return ofVersion.occurredAt > ofOriginal.occurredAt ? ofVersion : ofOriginal;
  }

  /** Every amendment and cancellation of a posted entry keeps a revision (QT-29). */
  private async findLastRevision(tx: TTx, journalEntryId: string): Promise<ILastChange | null> {
    const revision = await tx.journalEntryRevision.findFirst({
      where: { journalEntryId },
      orderBy: { revisionNo: 'desc' },
      select: { editedAt: true, editedBy: { select: { id: true, name: true } } },
    });
    return (
      revision && {
        occurredAt: revision.editedAt,
        actorId: revision.editedBy.id,
        actorName: revision.editedBy.name,
        before: null,
      }
    );
  }
}
