import {
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EJournalAttachmentPurpose,
  EJournalBlockerCode,
  EJournalEntryKind,
  EJournalEntryStatus,
  EJournalIssueSeverity,
  EPermissionAction,
  IJournalAttachment,
  IJournalAttachmentInput,
  IJournalEntryAttachments,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { fieldError, fieldsRejected } from '../../common/exceptions/fields-rejected';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { FileStorageService } from '../../storage/file-storage.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { AuditLogService, IAuditEntry } from '../audit-log/audit-log.service';
import { IJournalAccess, JournalAccessService, seesPayroll } from './journal-access.service';
import { JournalDraftSaveService } from './journal-draft-save.service';
import { JournalDraftWriterService } from './journal-draft-writer.service';
import { JournalEntryReadService } from './journal-entry-read.service';
import { journalEntryErrors } from './journal-entry.errors';
import { LedgerCatalogService } from './ledger-catalog.service';
import { LedgerWriteService } from './ledger-write.service';

type TTx = Prisma.TransactionClient;

/** Who changes the files, and why: one moment for the whole request. */
export interface IAttachmentActor {
  companyId: string;
  actorId: string;
  at: Date;
  /** `null` on a draft. */
  reason: string | null;
}

/** The request of a route, for the log of a refusal. */
export interface IAttachmentRequest {
  user: IAuthUser;
  audit: IAuditContext;
  path: string;
}

/** A downloaded file (route 3.9). */
export interface IJournalAttachmentFile {
  bytes: Buffer;
  fileName: string;
  contentType: string;
}

const ACTIVE_ATTACHMENT_SELECT = {
  id: true,
  storedFileId: true,
  purpose: true,
  fileCategory: true,
  note: true,
  version: true,
} satisfies Prisma.JournalEntryAttachmentSelect;

type TActiveAttachment = Prisma.JournalEntryAttachmentGetPayload<{
  select: typeof ACTIVE_ATTACHMENT_SELECT;
}>;

const statusBlocker = () =>
  journalEntryErrors.amendBlocked([
    { code: EJournalBlockerCode.StatusNotPosted, severity: EJournalIssueSeverity.Error },
  ]);

/**
 * The files of an entry (QT-11, data-design 5.6): attached, detached and described one at a time,
 * without the lock of the books and without touching the checksum. A draft is changed with the cell
 * Sửa; a posted or reversed entry with Sửa hủy, a reason and its period open (QT-11 f), and keeps
 * a file it lets go as detached; a cancelled entry keeps its files as they are.
 */
@Injectable()
export class JournalAttachmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: JournalAccessService,
    private readonly save: JournalDraftSaveService,
    private readonly writer: JournalDraftWriterService,
    private readonly ledger: LedgerWriteService,
    private readonly catalog: LedgerCatalogService,
    private readonly reads: JournalEntryReadService,
    private readonly storage: FileStorageService,
    private readonly auditLog: AuditLogService,
  ) {}

  /** Route 3.7 (chốt 6a A13). */
  async attach(
    request: IAttachmentRequest,
    id: string,
    input: { version: number; reason: string | null; files: IJournalAttachmentInput[] },
  ): Promise<IJournalEntryAttachments> {
    const companyId = workingCompanyOf(request.user);
    const access = await this.access.read(request.user.id, companyId);
    const ids = input.files.map(({ storedFileId }) => storedFileId);
    if (new Set(ids).size !== ids.length) {
      throw journalEntryErrors.rejected('files: a file is sent twice');
    }
    await this.save.inTransaction(request.audit, async (tx) => {
      const entry = await this.lockForFiles(tx, request, access, id, input.version, input.reason);
      const actor = { companyId, actorId: request.user.id, at: new Date(), reason: input.reason };
      const attached = await this.readActive(tx, id);
      if (attached.some(({ storedFileId }) => ids.includes(storedFileId))) {
        throw journalEntryErrors.rejected('files: a file is already attached to the entry');
      }
      await this.writer.takeOwnFiles(tx, companyId, input.files, actor);
      const auditEntries = await this.create(tx, id, input.files, actor, entry.isNumbered);
      await this.bumpEntry(tx, id, actor.actorId);
      return { result: null, auditEntries };
    });
    return this.answerList(companyId, access, id);
  }

  /** Route 3.8. */
  async detach(
    request: IAttachmentRequest,
    id: string,
    attachmentId: string,
    input: { version: number; reason: string | null },
  ): Promise<IJournalEntryAttachments> {
    const companyId = workingCompanyOf(request.user);
    const access = await this.access.read(request.user.id, companyId);
    await this.save.inTransaction(request.audit, async (tx) => {
      const entry = await this.lockForFiles(tx, request, access, id, input.version, input.reason);
      const actor = { companyId, actorId: request.user.id, at: new Date(), reason: input.reason };
      const row = (await this.readActive(tx, id)).find((file) => file.id === attachmentId);
      if (row === undefined) {
        throw journalEntryErrors.partNotFound('attachment');
      }
      const auditEntries = entry.isNumbered
        ? await this.markDetached(tx, id, [row], actor)
        : await this.deleteLinks(tx, id, [row], companyId);
      await this.keepBasis(tx, id);
      await this.bumpEntry(tx, id, actor.actorId);
      return { result: null, auditEntries };
    });
    return this.answerList(companyId, access, id);
  }

  /** Route 3.10: the category and the note of one file, by the version of the file. */
  async describe(
    request: IAttachmentRequest,
    id: string,
    attachmentId: string,
    input: { version: number; fileCategory?: string | null; note?: string | null },
  ): Promise<IJournalAttachment> {
    const companyId = workingCompanyOf(request.user);
    const access = await this.access.read(request.user.id, companyId);
    await this.save.inTransaction(request.audit, async (tx) => {
      // The version is the file's: whatever version of the entry the page holds.
      await this.lockForFiles(tx, request, access, id, null, null);
      const row = (await this.readActive(tx, id)).find((file) => file.id === attachmentId);
      if (row === undefined) {
        throw journalEntryErrors.partNotFound('attachment');
      }
      const changes = {
        ...(input.fileCategory === undefined ? {} : { fileCategory: input.fileCategory }),
        ...(input.note === undefined ? {} : { note: input.note }),
      };
      const moved = await tx.journalEntryAttachment.updateMany({
        where: { id: attachmentId, version: input.version, detachedAt: null },
        data: { ...changes, version: { increment: 1 } },
      });
      if (moved.count !== 1) {
        throw journalEntryErrors.stale();
      }
      return {
        result: null,
        auditEntries: [
          this.auditEntryOf(EAuditAction.Update, attachmentId, companyId, {
            before: { fileCategory: row.fileCategory, note: row.note, version: row.version },
            after: { journalEntryId: id, ...changes },
          }),
        ],
      };
    });
    const answer = await this.answerList(companyId, access, id);
    const file = answer.attachments.find((attachment) => attachment.id === attachmentId);
    if (file === undefined) {
      throw journalEntryErrors.partNotFound('attachment');
    }
    return file;
  }

  /**
   * Route 3.9: one file of the entry, detached ones included, since a revision still shows them.
   * Every download is logged (data-design section 6).
   */
  async open(
    user: IAuthUser,
    id: string,
    attachmentId: string,
    audit: IAuditContext,
  ): Promise<IJournalAttachmentFile> {
    const companyId = workingCompanyOf(user);
    const row = await this.prisma.journalEntryAttachment.findFirst({
      where: { id: attachmentId, journalEntryId: id, journalEntry: { companyId } },
      select: {
        storedFile: {
          select: { id: true, storageKey: true, fileName: true, contentType: true },
        },
      },
    });
    if (row === null) {
      throw journalEntryErrors.partNotFound('attachment');
    }
    const { storedFile } = row;
    const bytes = await this.storage.read(storedFile.storageKey);
    await this.prisma.$transaction((tx) =>
      this.auditLog.record(tx, audit, {
        action: EAuditAction.Export,
        objectType: EAuditObjectType.StoredFile,
        module: EAuditModule.Fin13,
        objectId: storedFile.id,
        companyId,
        after: { journalEntryId: id, attachmentId, fileName: storedFile.fileName },
      }),
    );
    return { bytes, fileName: storedFile.fileName, contentType: storedFile.contentType };
  }

  /**
   * Chốt 6a A6: an amendment sends the whole list of files. One left out is detached, one new is
   * attached, one described otherwise is changed: each with the reason of the amendment. What a file
   * was attached as stays: the form sends the basis of a reversal back as any other file. Runs in
   * the transaction of the amendment, which holds the entry and its period.
   */
  async applyAmendedList(
    tx: TTx,
    entryId: string,
    inputs: readonly IJournalAttachmentInput[],
    actor: IAttachmentActor,
  ): Promise<{ isChanged: boolean; auditEntries: IAuditEntry[] }> {
    const ids = inputs.map(({ storedFileId }) => storedFileId);
    if (new Set(ids).size !== ids.length) {
      throw journalEntryErrors.rejected('attachments: a file is sent twice');
    }
    const saved = await this.readActive(tx, entryId);
    const sent = new Map(inputs.map((input) => [input.storedFileId, input]));
    const savedIds = new Set(saved.map(({ storedFileId }) => storedFileId));
    const removed = saved.filter(({ storedFileId }) => !sent.has(storedFileId));
    const added = inputs.filter(({ storedFileId }) => !savedIds.has(storedFileId));
    const changed = saved.flatMap((row) => {
      const input = sent.get(row.storedFileId);
      const isSame =
        input === undefined || (input.fileCategory === row.fileCategory && input.note === row.note);
      return isSame ? [] : [{ row, input }];
    });
    await this.writer.takeOwnFiles(tx, actor.companyId, added, actor);
    const detached = await this.markDetached(tx, entryId, removed, actor);
    const updated: IAuditEntry[] = [];
    for (const { row, input } of changed) {
      await tx.journalEntryAttachment.update({
        where: { id: row.id },
        data: {
          fileCategory: input.fileCategory,
          note: input.note,
          version: { increment: 1 },
        },
      });
      updated.push(
        this.auditEntryOf(EAuditAction.Update, row.id, actor.companyId, {
          before: { fileCategory: row.fileCategory, note: row.note },
          after: {
            journalEntryId: entryId,
            fileCategory: input.fileCategory,
            note: input.note,
            reason: actor.reason,
          },
        }),
      );
    }
    const created = await this.create(tx, entryId, added, actor, true);
    await this.keepBasis(tx, entryId);
    return {
      isChanged: removed.length + added.length + changed.length > 0,
      auditEntries: [...detached, ...updated, ...created],
    };
  }

  /**
   * The entry row FOR UPDATE, its version, then who may change its files and on what terms. A
   * numbered entry also needs its period open, held FOR SHARE so that FIN-02 cannot lock it under
   * the change (QT-11 f). `version` is `null` when the file carries the version (route 3.10).
   */
  private async lockForFiles(
    tx: TTx,
    request: IAttachmentRequest,
    access: IJournalAccess,
    id: string,
    version: number | null,
    reason: string | null,
  ): Promise<{ isNumbered: boolean }> {
    const companyId = workingCompanyOf(request.user);
    await this.ledger.lockEntries(tx, companyId, [id]);
    const entry = await tx.journalEntry.findFirst({
      where: { id, companyId },
      select: { status: true, version: true, periodId: true },
    });
    if (entry === null) {
      throw journalEntryErrors.notFound();
    }
    if (version !== null && entry.version !== version) {
      throw journalEntryErrors.stale();
    }
    if (entry.status === EJournalEntryStatus.Cancelled) {
      throw statusBlocker();
    }
    if (entry.status === EJournalEntryStatus.Draft) {
      await this.access.assertAnyCell(
        access,
        [EPermissionAction.Update],
        request.audit,
        request.path,
      );
      return { isNumbered: false };
    }
    await this.access.assertAnyCell(
      access,
      [EPermissionAction.AmendPosted],
      request.audit,
      request.path,
    );
    // Route 3.10 takes no reason: it changes how a file is described, not which files hold.
    if (version !== null && reason === null) {
      throw journalEntryErrors.attachmentReasonRequired();
    }
    const [period] = await this.catalog.lockPeriods(tx, companyId, [entry.periodId]);
    if (period === undefined) {
      throw new Error(`The period of entry ${id} is not of its company`);
    }
    if (!period.isOpen) {
      throw journalEntryErrors.attachmentPeriodLocked(period.startDate.slice(0, 7));
    }
    return { isNumbered: true };
  }

  /**
   * QT-21 j: a reversal, draft or posted, rests on at least one file. Those attached later take the
   * place of the ones it was made with once these are gone, so that a wrong file can be replaced.
   * Read after the files changed, under the lock of the entry: two people cannot each take one of
   * the last two.
   */
  private async keepBasis(tx: TTx, entryId: string): Promise<void> {
    const { ReversalBasis } = EJournalAttachmentPurpose;
    const bare = await tx.journalEntry.count({
      where: {
        id: entryId,
        kind: EJournalEntryKind.Reversal,
        attachments: { none: { detachedAt: null, purpose: ReversalBasis } },
      },
    });
    if (bare === 0) {
      return;
    }
    const left = await tx.journalEntryAttachment.updateMany({
      where: { journalEntryId: entryId, detachedAt: null },
      data: { purpose: ReversalBasis },
    });
    if (left.count === 0) {
      throw fieldsRejected([fieldError('attachments', EApiErrorCode.FieldRequired)]);
    }
  }

  private async readActive(tx: TTx, entryId: string): Promise<TActiveAttachment[]> {
    return tx.journalEntryAttachment.findMany({
      where: { journalEntryId: entryId, detachedAt: null },
      orderBy: { attachedAt: 'asc' },
      select: ACTIVE_ATTACHMENT_SELECT,
    });
  }

  /** Attaching is a Tạo whatever the status (FIN-21 QT-35). */
  private async create(
    tx: TTx,
    entryId: string,
    files: readonly IJournalAttachmentInput[],
    actor: IAttachmentActor,
    isNumbered: boolean,
  ): Promise<IAuditEntry[]> {
    const created = await Promise.all(
      files.map((file) =>
        tx.journalEntryAttachment.create({
          data: {
            journalEntryId: entryId,
            storedFileId: file.storedFileId,
            purpose: file.purpose,
            fileCategory: file.fileCategory,
            note: file.note,
            attachedById: actor.actorId,
            attachedAt: actor.at,
            attachReason: isNumbered ? actor.reason : null,
          },
          select: { id: true, storedFileId: true, fileCategory: true },
        }),
      ),
    );
    return created.map((row) =>
      this.auditEntryOf(EAuditAction.Create, row.id, actor.companyId, {
        before: null,
        after: {
          journalEntryId: entryId,
          storedFileId: row.storedFileId,
          fileCategory: row.fileCategory,
          reason: isNumbered ? actor.reason : null,
        },
      }),
    );
  }

  /**
   * A numbered entry keeps the link of a file it lets go, marked as detached (data-design 3.3): a
   * Sửa in the log, saying when the entry is left without the file it needs.
   */
  private async markDetached(
    tx: TTx,
    entryId: string,
    rows: readonly TActiveAttachment[],
    actor: IAttachmentActor,
  ): Promise<IAuditEntry[]> {
    if (rows.length === 0) {
      return [];
    }
    const moved = await tx.journalEntryAttachment.updateMany({
      where: { id: { in: rows.map(({ id }) => id) }, detachedAt: null },
      data: {
        detachedById: actor.actorId,
        detachedAt: actor.at,
        detachReason: actor.reason,
        version: { increment: 1 },
      },
    });
    if (moved.count !== rows.length) {
      throw journalEntryErrors.stale();
    }
    const view = await this.reads.findView(tx, actor.companyId, entryId, { canSeePayroll: true });
    const missingAttachment = (view?.missingAttachmentReasons.length ?? 0) > 0;
    return rows.map((row) =>
      this.auditEntryOf(EAuditAction.Update, row.id, actor.companyId, {
        before: { detachedAt: null },
        after: {
          journalEntryId: entryId,
          storedFileId: row.storedFileId,
          detachedAt: actor.at,
          reason: actor.reason,
          missingAttachment,
        },
      }),
    );
  }

  /** A draft has no number: the link goes, logged as a Xóa (FIN-21 QT-35). */
  private async deleteLinks(
    tx: TTx,
    entryId: string,
    rows: readonly TActiveAttachment[],
    companyId: string,
  ): Promise<IAuditEntry[]> {
    await tx.journalEntryAttachment.deleteMany({
      where: { journalEntryId: entryId, id: { in: rows.map(({ id }) => id) } },
    });
    return rows.map((row) =>
      this.auditEntryOf(EAuditAction.Delete, row.id, companyId, {
        before: { journalEntryId: entryId, storedFileId: row.storedFileId },
        after: null,
      }),
    );
  }

  /** The version of the entry moves with its files: the page writes with the one it read. */
  private async bumpEntry(tx: TTx, id: string, actorId: string): Promise<void> {
    await tx.journalEntry.update({
      where: { id },
      data: { version: { increment: 1 }, updatedById: actorId },
    });
  }

  private auditEntryOf(
    action: EAuditAction,
    attachmentId: string,
    companyId: string,
    values: { before: Record<string, unknown> | null; after: Record<string, unknown> | null },
  ): IAuditEntry {
    return {
      action,
      objectType: EAuditObjectType.JournalEntryAttachment,
      module: EAuditModule.Fin13,
      objectId: attachmentId,
      companyId,
      ...values,
    };
  }

  private async answerList(
    companyId: string,
    access: IJournalAccess,
    id: string,
  ): Promise<IJournalEntryAttachments> {
    const entry = await this.reads.findView(this.prisma, companyId, id, {
      canSeePayroll: seesPayroll(access),
    });
    if (entry === null) {
      throw journalEntryErrors.notFound();
    }
    return {
      version: entry.version,
      attachments: entry.attachments,
      missingAttachmentReasons: entry.missingAttachmentReasons,
    };
  }
}
