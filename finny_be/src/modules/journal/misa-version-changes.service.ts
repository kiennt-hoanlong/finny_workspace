import { EAuditAction, EAuditObjectType, EMisaEntryAction, IMisaEntryRead } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { PermissionsService } from '../access-control/permissions.service';
import { AuditLogService, ILastChange } from '../audit-log/audit-log.service';
import { describeChangeActor } from '../audit-log/change-actor';
import { IMisaClosable, isChangedUnlisted } from './misa-closing.rules';
import { TMisaStandingRow } from './misa-version-content';
import { readMisaStep } from './misa-version-log';
import { misaVersionErrors } from './misa-version.errors';
import {
  compareRead,
  composeMisaActions,
  ISeenContents,
  isInMisaVersion,
  isMisaChoiceMade,
  readMisaMarks,
} from './misa-version.rules';

type TTx = Prisma.TransactionClient;

type TNumberedRow = Pick<IMisaClosable, 'row' | 'entryNumber'>;

/** What the caller asks for, on the entry as their page read it. */
export interface IMisaAsk {
  action: EMisaEntryAction;
  read: IMisaEntryRead;
  actorId: string;
  /** Whether the entry is what is asked for, once the caller made the last change of that kind. */
  isDone: () => Promise<boolean>;
}

/** Of an entry the page did not show. */
const SEEN_NOTHING: ISeenContents = { isOriginalSame: false, isVersionSame: false };

/** Tells a write to the MISA version that its page is behind, and who got there first. */
@Injectable()
export class MisaVersionChangesService {
  constructor(
    private readonly auditLog: AuditLogService,
    private readonly permissions: PermissionsService,
  ) {}

  /**
   * The entry is as the page read it, and what is asked for is on that page: else a refusal. `true`
   * for what is sent again by whoever did it last, as when its answer was lost: it is done, and
   * nothing is written twice (FIN-01 mục 6 dòng 7).
   */
  async assertCurrent(
    tx: TTx,
    entry: TMisaStandingRow,
    entryNumber: string,
    ask: IMisaAsk,
  ): Promise<boolean> {
    const { misaVersion: row, status } = entry;
    const isEdit = ask.action === EMisaEntryAction.Edit;
    const isPresent = isInMisaVersion(entry, row);
    // UC 4.18, 2a. One that was edited, then left the version, is a choice made since (UC 4.20).
    if (!isPresent && (isEdit || row === null)) {
      throw misaVersionErrors.notFound(entryNumber);
    }
    const marks = readMisaMarks(entry, row);
    const seen = compareRead(entry, row, ask.read);
    if (seen.isOriginalSame && seen.isVersionSame) {
      const offered = isPresent
        ? composeMisaActions({ marks, status, canWrite: true, isPayHidden: false })
        : [];
      if (offered.includes(ask.action)) {
        return false;
      }
      throw isEdit ? misaVersionErrors.needsReview(entryNumber) : misaVersionErrors.handled();
    }
    const change = await this.findUnseenChange(tx, entry, seen);
    // `null` when the original is what changed last.
    const step =
      change?.objectType === EAuditObjectType.MisaVersionEntry ? readMisaStep(change.after) : null;
    const isOwn = change?.actorId === ask.actorId;
    const isNext = seen.isOriginalSame && row?.version === ask.read.version + 1;
    if (isOwn && isNext && step === ask.action && (await ask.isDone())) {
      return true;
    }
    if (!isOwn && isMisaChoiceMade(ask.action, marks, step)) {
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
      const { isOriginalSame, isVersionSame } = compareRead(row, row.misaVersion, read);
      return !isOriginalSame || !isVersionSame;
    });
    if (behind !== undefined) {
      const seen = compareRead(behind.row, behind.row.misaVersion, behind.read);
      const change = await this.findUnseenChange(tx, behind.row, seen);
      throw await this.composeChanged(tx, behind, change, actorId);
    }
    entries.forEach(({ row, entryNumber, isLeftOpen, closing }) => {
      if (!isInMisaVersion(row, row.misaVersion)) {
        throw misaVersionErrors.notFound(entryNumber);
      }
      if (closing !== null) {
        throw closing.byId === actorId
          ? misaVersionErrors.changedByYou(entryNumber, closing.at)
          : misaVersionErrors.handled();
      }
      if (readMisaMarks(row, row.misaVersion).isOriginalChanged && !isLeftOpen) {
        throw misaVersionErrors.needsReview(entryNumber);
      }
    });
  }

  /** 4a for the open entries of the period that were not on the list: none of them changed since. */
  async assertUnlistedSame(
    tx: TTx,
    entries: readonly TNumberedRow[],
    actorId: string,
  ): Promise<void> {
    const changed = entries.find(({ row }) => isChangedUnlisted(row));
    if (changed === undefined) {
      return;
    }
    const change = await this.findUnseenChange(tx, changed.row, SEEN_NOTHING);
    throw await this.composeChanged(tx, changed, change, actorId);
  }

  /** MSG-CHUNG-02, or 03 when the caller made the change. */
  private async composeChanged(
    tx: TTx,
    { row, entryNumber }: TNumberedRow,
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
    seen: ISeenContents,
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
