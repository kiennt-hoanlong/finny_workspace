import { createHash } from 'node:crypto';
import {
  EPermissionAction,
  EStoredFilePurpose,
  IUploadedJournalFile,
  JOURNAL_ATTACHMENT_FILE_FIELD,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { detectDocumentType } from '../../storage/document-type';
import { FileStorageService } from '../../storage/file-storage.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { JournalAccessService } from './journal-access.service';
import { IPreviewRequest } from './journal-entry-preview.service';
import { journalEntryErrors } from './journal-entry.errors';

/** `stored_files.fileName` is a varchar(255). */
const FILE_NAME_MAX_LENGTH = 255;

/** What a file without a known document type is kept as: the voucher may be any file (QT-11). */
const UNKNOWN_CONTENT_TYPE = 'application/octet-stream';

/**
 * Catalogue 1.9: whoever may write an entry or attach a file to one, or keep the evidence of a
 * discrepancy they mark as resolved (route 7.4).
 */
const UPLOAD_CELLS = [
  EPermissionAction.Create,
  EPermissionAction.Update,
  EPermissionAction.Post,
  EPermissionAction.AmendPosted,
  EPermissionAction.ConfirmDifference,
] as const;

/** An uploaded file as multer hands it over, kept in memory. */
export interface IJournalUploadedFile {
  originalname: string;
  size: number;
  buffer: Buffer;
}

/** Multer reads the name as latin1; browsers send it as UTF-8. */
const readFileName = (name: string): string =>
  Buffer.from(name, 'latin1').toString('utf8').slice(0, FILE_NAME_MAX_LENGTH);

/**
 * Route 1.9: a voucher file kept for the caller at the working company, to attach when an entry is
 * saved (1.1, 1.2) by the same caller (catalogue section 4). Nothing is logged here: attaching it is.
 *
 * FIN-21 QT-16: a file of the same content the company already keeps, or one shared by every
 * company, is told about, never refused.
 */
@Injectable()
export class JournalAttachmentUploadService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: JournalAccessService,
    private readonly storage: FileStorageService,
  ) {}

  async upload(
    { user, audit, path }: IPreviewRequest,
    file: IJournalUploadedFile | undefined,
  ): Promise<IUploadedJournalFile> {
    const companyId = workingCompanyOf(user);
    await this.access.assertAnyCell(
      await this.access.read(user.id, companyId),
      UPLOAD_CELLS,
      audit,
      path,
    );
    if (file === undefined || file.size === 0) {
      throw journalEntryErrors.rejected(
        `${JOURNAL_ATTACHMENT_FILE_FIELD}: a file that is not empty`,
      );
    }
    const contentHash = createHash('sha256').update(file.buffer).digest('hex');
    const duplicate = await this.prisma.storedFile.findFirst({
      where: {
        contentHash,
        purpose: EStoredFilePurpose.JournalEvidence,
        OR: [{ companyId }, { companyId: null }],
      },
      orderBy: [{ uploadedAt: 'asc' }, { id: 'asc' }],
      select: { id: true, fileName: true },
    });
    const storageKey = await this.storage.save(file.buffer, EStoredFilePurpose.JournalEvidence);
    try {
      const stored = await this.prisma.storedFile.create({
        data: {
          storageKey,
          fileName: readFileName(file.originalname),
          contentType: detectDocumentType(file.buffer) ?? UNKNOWN_CONTENT_TYPE,
          sizeBytes: file.size,
          uploadedById: user.id,
          companyId,
          purpose: EStoredFilePurpose.JournalEvidence,
          contentHash,
        },
        select: { id: true, fileName: true, sizeBytes: true },
      });
      return {
        storedFileId: stored.id,
        fileName: stored.fileName,
        byteSize: stored.sizeBytes,
        duplicateOf:
          duplicate === null ? null : { storedFileId: duplicate.id, fileName: duplicate.fileName },
      };
    } catch (error) {
      // The bytes without their row would never be found again, nor removed.
      await this.storage.remove(storageKey);
      throw error;
    }
  }
}
