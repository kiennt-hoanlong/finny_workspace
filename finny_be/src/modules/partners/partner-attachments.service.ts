import {
  EAuditAction,
  EAuditObjectType,
  EPartnerStatus,
  EStoredFilePurpose,
  IFileRecords,
} from '@finny/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { isUniqueViolation } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import { detectDocumentType } from '../../storage/document-type';
import {
  IStoredFileContent,
  IStoredFileOwner,
  IUploadedFile,
  UploadedFilesService,
} from '../../storage/uploaded-files.service';
import { IAuditEntry } from '../audit-log/audit-log.service';
import { FileUploadsService } from '../files/file-uploads.service';
import { PartnerEntriesService } from '../journal/partner-entries.service';
import { AttachPartnerFileDto } from './dto/attach-partner-file.dto';
import { UpdatePartnerAttachmentDto } from './dto/update-partner-attachment.dto';
import {
  IPartnerAttachmentView,
  IUploadedPartnerFileView,
  PARTNER_ATTACHMENT_AUDIT_SELECT,
  PARTNER_ATTACHMENT_ORDER,
  PARTNER_ATTACHMENT_VIEW_SELECT,
  partnerAttachmentAuditEntry,
  toPartnerAttachmentView,
  TPartnerAttachmentRow,
} from './partner-attachment.view';
import { diffAuditValues, PartnerAuditService, partnerAuditEntry } from './partner-audit.service';
import {
  missingPartnerError,
  partnerFileAlreadyAttachedError,
  partnerFileNotAttachableError,
} from './partner-errors';
import { findReusableFilesWhere, PartnerFileRecordsService } from './partner-file-records.service';
import { isAlreadySaved } from './partner-repeats';
import { LIVE_PARTNER } from './partner-scope';
import { PartnerVersionsService } from './partner-versions.service';

type TClient = Prisma.TransactionClient;

/** Whose an upload for a partner is: its uploader's, and no company's. */
const ownerOf = ({ id }: Pick<IAuthUser, 'id'>): IStoredFileOwner => ({
  uploadedById: id,
  companyId: null,
  purpose: EStoredFilePurpose.PartnerDocument,
});

/**
 * "Tệp đính kèm" of a partner (FIN-03 UC 4.3 step 1; FIN-21 UC-05 to UC-07). The controller checks the
 * cells of FIN-03. A partner takes, changes and lets go of files at any time, until it is merged: its
 * files are then only read. A file taken off, or left by a partner deleted, stays in the store.
 */
@Injectable()
export class PartnerAttachmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly uploads: FileUploadsService,
    private readonly files: UploadedFilesService,
    private readonly records: PartnerFileRecordsService,
    private readonly entries: PartnerEntriesService,
    private readonly versions: PartnerVersionsService,
    private readonly audit: PartnerAuditService,
  ) {}

  async findAll(partnerId: string): Promise<IPartnerAttachmentView[]> {
    const partner = await this.prisma.partner.findUnique({
      where: { id: partnerId, ...LIVE_PARTNER },
      select: {
        attachments: { select: PARTNER_ATTACHMENT_VIEW_SELECT, orderBy: PARTNER_ATTACHMENT_ORDER },
      },
    });
    if (!partner) {
      throw await missingPartnerError(this.prisma, partnerId);
    }
    return this.toViews(this.prisma, partner.attachments);
  }

  /** FIN-21 UC-05 steps 4 and 5: any kind of file, kept until it is attached or a day has passed. */
  async upload(
    user: IAuthUser,
    file: IUploadedFile | undefined,
    request: { context: IAuditContext; path: string },
  ): Promise<IUploadedPartnerFileView> {
    // The route names the cell, so the upload asks for none.
    const target = {
      purpose: EStoredFilePurpose.PartnerDocument,
      module: null,
      isShared: true,
    } as const;
    const stored = await this.uploads.upload(user, file, target, request);
    return {
      ...stored,
      duplicateOf: await this.records.findDuplicate(stored.storedFileId, user),
    };
  }

  /**
   * FIN-21 UC-05 step 6: the upload itself, or the file of the same content kept already ("Dùng tệp
   * đã có"), for which the copy uploaded proves that the caller holds what it holds. Serializable:
   * the partner may be merged meanwhile.
   */
  async attach(
    partnerId: string,
    { storedFileId, existingFileId, ...description }: AttachPartnerFileDto,
    user: IAuthUser,
    context: IAuditContext,
  ): Promise<IPartnerAttachmentView> {
    try {
      return await this.prisma.serializable(async (tx) => {
        await this.assertPartnerTakesFiles(tx, partnerId, context);
        const upload = await tx.storedFile.findFirst({
          where: { id: storedFileId, ...ownerOf(user) },
          select: { contentHash: true, uploadedAt: true },
        });
        if (!upload) {
          throw partnerFileNotAttachableError();
        }
        const fileId = existingFileId ?? storedFileId;
        const held = await tx.partnerAttachment.findUnique({
          where: { partnerId_storedFileId: { partnerId, storedFileId: fileId } },
          select: { ...PARTNER_ATTACHMENT_VIEW_SELECT, attachedById: true, attachedAt: true },
        });
        if (held) {
          // Attached by the caller since that upload: "Tải lên" sent again finds it done.
          const isRepeat =
            held.attachedById === user.id &&
            held.attachedAt >= upload.uploadedAt &&
            isAlreadySaved(held, description);
          if (isRepeat) {
            return this.toView(tx, held);
          }
          throw partnerFileAlreadyAttachedError();
        }
        const fileEntries =
          existingFileId === null
            ? await this.takeUpload(tx, storedFileId, user)
            : await this.takeExisting(tx, existingFileId, upload.contentHash, user);
        const { id } = await tx.partnerAttachment.create({
          data: { partnerId, storedFileId: fileId, ...description, attachedById: user.id },
          select: { id: true },
        });
        const link = { id, partnerId, storedFileId: fileId, ...description };
        await this.audit.record(tx, context, [
          ...fileEntries,
          partnerAttachmentAuditEntry(EAuditAction.Create, link),
        ]);
        return this.toView(
          tx,
          await tx.partnerAttachment.findUniqueOrThrow({
            where: { id },
            select: PARTNER_ATTACHMENT_VIEW_SELECT,
          }),
        );
      });
    } catch (error) {
      // The same file put on the partner twice at one moment.
      throw isUniqueViolation(error) ? partnerFileAlreadyAttachedError() : error;
    }
  }

  /** FIN-21 UC-05 A3: "Loại hồ sơ" and "Ghi chú", on the row as the page read it. */
  async update(
    partnerId: string,
    attachmentId: string,
    { expectedUpdatedAt, ...description }: UpdatePartnerAttachmentDto,
    context: IAuditContext,
  ): Promise<IPartnerAttachmentView> {
    return this.prisma.serializable(async (tx) => {
      await this.assertPartnerTakesFiles(tx, partnerId, context);
      const current = await tx.partnerAttachment.findFirst({
        where: { id: attachmentId, partnerId },
        select: PARTNER_ATTACHMENT_VIEW_SELECT,
      });
      if (!current) {
        return this.versions.refuseMissingAttachment(tx, attachmentId, context);
      }
      const isSaved = isAlreadySaved(current, description);
      const sentFrom = { expectedUpdatedAt, context };
      await this.versions.assertAttachmentFresh(tx, current, sentFrom, isSaved);
      const { category, note, storedFile } = current;
      const change = diffAuditValues({ category, note }, description);
      if (isSaved || !change) {
        return this.toView(tx, current);
      }
      const updated = await tx.partnerAttachment.update({
        where: { id: attachmentId },
        data: description,
        select: PARTNER_ATTACHMENT_VIEW_SELECT,
      });
      const link = { partnerId, storedFileId: storedFile.id };
      await this.audit.record(
        tx,
        context,
        partnerAuditEntry(EAuditAction.Update, EAuditObjectType.PartnerAttachment, attachmentId, {
          before: { ...link, ...change.before },
          after: { ...link, ...change.after },
        }),
      );
      return this.toView(tx, updated);
    });
  }

  /** FIN-21 UC-07 A1: the link goes for good, the file and its other links stay. */
  async remove(partnerId: string, attachmentId: string, context: IAuditContext): Promise<void> {
    await this.prisma.serializable(async (tx) => {
      await this.assertPartnerTakesFiles(tx, partnerId, context);
      const link = await tx.partnerAttachment.findFirst({
        where: { id: attachmentId, partnerId },
        select: PARTNER_ATTACHMENT_AUDIT_SELECT,
      });
      if (!link) {
        await this.versions.assertAttachmentRemovedByCaller(tx, attachmentId, context);
        return;
      }
      await tx.partnerAttachment.delete({ where: { id: attachmentId } });
      const entry = partnerAttachmentAuditEntry(EAuditAction.Delete, link);
      await this.audit.record(tx, context, entry);
    });
  }

  /**
   * FIN-21 UC-06 steps 2 and 3. No line of the log: opening a file changes nothing. The type is what
   * the bytes say, never the name, so that a browser shows a PDF or a photo and nothing else.
   */
  async open(partnerId: string, attachmentId: string): Promise<IStoredFileContent> {
    const file = await this.files.read(await this.findFileId(partnerId, attachmentId));
    return { ...file, contentType: detectDocumentType(file.bytes) ?? 'application/octet-stream' };
  }

  /** "Đang gắn với N bản ghi" (FIN-21 UC-06 step 4). */
  async findRecords(
    partnerId: string,
    attachmentId: string,
    user: IAuthUser,
  ): Promise<IFileRecords> {
    return this.records.find(await this.findFileId(partnerId, attachmentId), user);
  }

  /**
   * FIN-03 QT-13.3 a: the partner kept takes the files of the partner merged that it does not hold,
   * the same files with who attached them and when; the partner merged keeps its own. Answers with
   * the lines for the log, which the merge records.
   */
  async copyAll(
    tx: TClient,
    { fromId, toId }: { fromId: string; toId: string },
  ): Promise<IAuditEntry[]> {
    const links = await tx.partnerAttachment.findMany({
      where: {
        partnerId: fromId,
        storedFile: { partnerAttachments: { none: { partnerId: toId } } },
      },
      orderBy: PARTNER_ATTACHMENT_ORDER,
      select: {
        storedFileId: true,
        category: true,
        note: true,
        attachedById: true,
        attachedAt: true,
      },
    });
    if (links.length === 0) {
      return [];
    }
    const copies = await tx.partnerAttachment.createManyAndReturn({
      data: links.map((link) => ({ ...link, partnerId: toId })),
      select: PARTNER_ATTACHMENT_AUDIT_SELECT,
    });
    return copies.map((copy) => partnerAttachmentAuditEntry(EAuditAction.Create, copy));
  }

  /** The files of a partner being deleted: a line each, which the deletion records. */
  async removeAll(tx: TClient, partnerId: string): Promise<IAuditEntry[]> {
    const links = await tx.partnerAttachment.findMany({
      where: { partnerId },
      orderBy: PARTNER_ATTACHMENT_ORDER,
      select: PARTNER_ATTACHMENT_AUDIT_SELECT,
    });
    await tx.partnerAttachment.deleteMany({ where: { partnerId } });
    return links.map((link) => partnerAttachmentAuditEntry(EAuditAction.Delete, link));
  }

  private async toViews(
    client: TClient,
    rows: readonly TPartnerAttachmentRow[],
  ): Promise<IPartnerAttachmentView[]> {
    const fileIds = rows.map(({ storedFile }) => storedFile.id);
    const entryCounts = await this.entries.countByFile(client, fileIds);
    return rows.map((row) => toPartnerAttachmentView(row, entryCounts));
  }

  private async toView(
    client: TClient,
    row: TPartnerAttachmentRow,
  ): Promise<IPartnerAttachmentView> {
    return toPartnerAttachmentView(
      row,
      await this.entries.countByFile(client, [row.storedFile.id]),
    );
  }

  private async findFileId(partnerId: string, attachmentId: string): Promise<string> {
    const link = await this.prisma.partnerAttachment.findFirst({
      where: { id: attachmentId, partnerId },
      select: { storedFileId: true },
    });
    if (!link) {
      throw new NotFoundException('The partner has no such file');
    }
    return link.storedFileId;
  }

  /** "Vẫn tải lên", or a file of its own: the log says that Finny keeps it from now on. */
  private async takeUpload(
    tx: TClient,
    storedFileId: string,
    user: IAuthUser,
  ): Promise<IAuditEntry[]> {
    if (!(await this.files.attach(tx, [storedFileId], ownerOf(user)))) {
      throw partnerFileNotAttachableError();
    }
    const { fileName, sizeBytes } = await tx.storedFile.findUniqueOrThrow({
      where: { id: storedFileId },
      select: { fileName: true, sizeBytes: true },
    });
    return [
      partnerAuditEntry(EAuditAction.Create, EAuditObjectType.StoredFile, storedFileId, {
        after: { fileName, sizeBytes, companyId: null },
      }),
    ];
  }

  /**
   * "Dùng tệp đã có". A file of one company is shared by all from then on, as the partner is
   * (FIN-21, "Pháp nhân của tệp"): the log says whose it was.
   */
  private async takeExisting(
    tx: TClient,
    storedFileId: string,
    contentHash: string | null,
    user: IAuthUser,
  ): Promise<IAuditEntry[]> {
    const file = await tx.storedFile.findFirst({
      where: {
        AND: [await findReusableFilesWhere(tx, user.id), { id: storedFileId, contentHash }],
      },
      select: { companyId: true },
    });
    if (!file || contentHash === null) {
      throw partnerFileNotAttachableError();
    }
    const { companyId } = file;
    if (companyId === null) {
      return [];
    }
    await tx.storedFile.update({ where: { id: storedFileId }, data: { companyId: null } });
    return [
      partnerAuditEntry(EAuditAction.Update, EAuditObjectType.StoredFile, storedFileId, {
        companyId,
        before: { companyId },
        after: { companyId: null },
      }),
    ];
  }

  private async assertPartnerTakesFiles(
    tx: TClient,
    partnerId: string,
    context: IAuditContext,
  ): Promise<void> {
    const partner = await tx.partner.findUnique({
      where: { id: partnerId, ...LIVE_PARTNER },
      select: { status: true },
    });
    if (!partner) {
      return this.versions.refuseMissingPartner(tx, partnerId, context);
    }
    if (partner.status === EPartnerStatus.Merged) {
      throw await this.versions.mergedPartnerError(tx, partnerId);
    }
  }
}
