import { EAuditAction, EAuditObjectType, EMisaEntryAction, IMisaEntryRead } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { PermissionsService } from '../access-control/permissions.service';
import { AuditLogService, ILastChange } from '../audit-log/audit-log.service';
import { describeChangeActor } from '../audit-log/change-actor';
import { TMisaStandingRow } from './misa-version-content';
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

/** An entry of the list "Chốt version MISA", as it is now and as the list had it. */
export interface IMisaClosable {
  row: TMisaStandingRow;
  entryNumber: string;
  read: IMisaEntryRead;
  isLeftOpen: boolean;
}

/** Which of the two contents of an entry is still the one that was read. */
interface ISeen {
  isOriginalSame: boolean;
  isVersionSame: boolean;
}

const compareRead = (row: TMisaStandingRow, read: IMisaEntryRead): ISeen => ({
  isOriginalSame: read.originalChanges === originalChangesOf(row),
  isVersionSame: read.version === (row.misaVersion?.version ?? 0),
});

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
    entry: TMisaStandingRow,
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
    const seen = compareRead(entry, ask.read);
    if (seen.isOriginalSame && seen.isVersionSame) {
      const offered = isPresent
        ? composeMisaActions({ marks, status, canWrite: true, isPayHidden: false })
        : [];
      if (offered.includes(ask.action)) {
        return;
      }
      throw isEdit ? misaVersionErrors.needsReview(entryNumber) : misaVersionErrors.handled();
    }
    const change = await this.findUnseenChange(tx, entry, seen);
    // `null` when the original is what changed last.
    const step =
      change?.objectType === EAuditObjectType.MisaVersionEntry ? readMisaStep(change.after) : null;
    if (change?.actorId !== ask.actorId && isMisaChoiceMade(ask.action, marks, step)) {
      throw misaVersionErrors.handled();
    }
    throw await this.composeChanged(tx, { row: entry, entryNumber }, change, ask.actorId);
  }

  /**
   * UC 4.19: every entry of the list is as it was read, and may be closed, or left open, as asked:
   * else a refusal, that of an entry someone changed (4a) before any other.
   */
  async assertClosable(tx: TTx, entries: readonly IMisaClosable[], actorId: string): Promise<void> {
    const behind = entries.find(({ row, read }) => {
      const { isOriginalSame, isVersionSame } = compareRead(row, read);
      return !isOriginalSame || !isVersionSame;
    });
    if (behind !== undefined) {
      const seen = compareRead(behind.row, behind.read);
      const change = await this.findUnseenChange(tx, behind.row, seen);
      throw await this.composeChanged(tx, behind, change, actorId);
    }
    entries.forEach(({ row, entryNumber, isLeftOpen }) => {
      const { isClosed, isOriginalChanged } = readMisaMarks(row, row.misaVersion);
      if (!isInMisaVersion(row, row.misaVersion)) {
        throw misaVersionErrors.notFound(entryNumber);
      }
      if (isClosed) {
        throw misaVersionErrors.handled();
      }
      if (isOriginalChanged && !isLeftOpen) {
        throw misaVersionErrors.needsReview(entryNumber);
      }
    });
  }

  /** MSG-CHUNG-02, or 03 when the caller made the change. */
  private async composeChanged(
    tx: TTx,
    { row, entryNumber }: Pick<IMisaClosable, 'row' | 'entryNumber'>,
    change: ILastChange | null,
    actorId: string,
  ): Promise<AppException> {
    if (change?.actorId === actorId) {
      return misaVersionErrors.changedByYou(entryNumber, change.occurredAt);
    }
    const actor = await describeChangeActor(change, row.updatedAt, (line) =>
      this.permissions.findRoleOfChange(tx, line),
    );
    return misaVersionErrors.changed(entryNumber, actor);
  }

  /** The newest change the page has not seen: here, or to the original. */
  private async findUnseenChange(
    tx: TTx,
    { id: objectId, companyId }: TMisaStandingRow,
    seen: ISeen,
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
