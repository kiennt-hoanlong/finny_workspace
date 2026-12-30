import { EAuditAction, EAuditModule, EAuditObjectType } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { FileStorageService } from '../../storage/file-storage.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { IJournalAttachmentFile, JournalAttachmentsService } from './journal-attachments.service';

/** The files an entry shows in the MISA version. */
@Injectable()
export class MisaVersionFilesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly originals: JournalAttachmentsService,
    private readonly storage: FileStorageService,
    private readonly auditLog: AuditLogService,
  ) {}

  /**
   * One file, by the id the page of the entry gave it: of the entry as edited here, or of the
   * original it still follows. Every download is logged, as that of the original is.
   */
  async open(
    user: IAuthUser,
    id: string,
    attachmentId: string,
    audit: IAuditContext,
  ): Promise<IJournalAttachmentFile> {
    const companyId = workingCompanyOf(user);
    const row = await this.prisma.misaVersionAttachment.findFirst({
      where: { id: attachmentId, journalEntryId: id, misaEntry: { companyId } },
      select: {
        storedFile: { select: { id: true, storageKey: true, fileName: true, contentType: true } },
      },
    });
    if (row === null) {
      return this.originals.open(user, id, attachmentId, audit);
    }
    const { id: fileId, storageKey, fileName, contentType } = row.storedFile;
    const bytes = await this.storage.read(storageKey);
    await this.prisma.$transaction((tx) =>
      this.auditLog.record(tx, audit, {
        action: EAuditAction.Export,
        objectType: EAuditObjectType.StoredFile,
        module: EAuditModule.Fin13,
        objectId: fileId,
        companyId,
        after: { journalEntryId: id, attachmentId, fileName },
      }),
    );
    return { bytes, fileName, contentType };
  }
}
