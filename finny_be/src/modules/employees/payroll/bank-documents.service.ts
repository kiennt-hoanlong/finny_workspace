import { EApiErrorCode, IEmployeeDocument } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { fieldError, fieldsRejected } from '../../../common/exceptions/fields-rejected';
import { IAuthUser } from '../../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../../database/prisma.service';
import { BANK_DOCUMENT_FOLDER, FileStorageService } from '../../../storage/file-storage.service';
import { NEVER_ATTACHED_FILE_WHERE } from '../../../storage/unattached-file';
import { checkBankDocument } from './bank-document.rules';

const FILE_NAME_MAX_LENGTH = 255;

/** An uploaded file as multer hands it over, kept in memory. */
export interface IUploadedFile {
  originalname: string;
  size: number;
  buffer: Buffer;
}

/** Multer reads the name as latin1; browsers send it as UTF-8. */
const readFileName = (name: string): string =>
  Buffer.from(name, 'latin1').toString('utf8').slice(0, FILE_NAME_MAX_LENGTH);

const invalidDocument = (field: string): never => {
  throw fieldsRejected([fieldError(field, EApiErrorCode.BankDocumentInvalid)]);
};

/**
 * The bank documents of payroll requests (QT-44.2 f): uploaded first, attached to one request when
 * it is sent. Only the uploader attaches it, once; one left unattached is removed at 02:00.
 */
@Injectable()
export class BankDocumentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: FileStorageService,
  ) {}

  /** Đ2h: a PDF or a photo of 20 MB at most, read from its content. */
  async upload(user: IAuthUser, file: IUploadedFile | undefined): Promise<IEmployeeDocument> {
    if (!file) {
      throw fieldsRejected([fieldError('file', EApiErrorCode.BankDocumentRequired)]);
    }
    const contentType = checkBankDocument(file.buffer, file.size) ?? invalidDocument('file');
    const storageKey = await this.storage.save(file.buffer, BANK_DOCUMENT_FOLDER);
    const stored = await this.prisma.storedFile.create({
      data: {
        storageKey,
        fileName: readFileName(file.originalname),
        contentType,
        sizeBytes: file.size,
        uploadedById: user.id,
      },
      select: { id: true, fileName: true, sizeBytes: true },
    });
    return stored;
  }

  /**
   * Attaches the document to the request being written: the caller uploaded it and no request
   * holds it yet; the unique index on the request's document stops a second request at once.
   */
  async findAttachable(
    tx: Prisma.TransactionClient,
    documentId: string,
    userId: string,
    field: string,
  ): Promise<{ id: string; fileName: string }> {
    const where = { id: documentId, uploadedById: userId, ...NEVER_ATTACHED_FILE_WHERE };
    const document = await tx.storedFile.findFirst({
      where,
      select: { id: true, fileName: true },
    });
    if (!document) {
      return invalidDocument(field);
    }
    // Marked for good: the 02:00 job removes only a file no record ever took.
    await tx.storedFile.updateMany({ where, data: { attachedAt: new Date() } });
    return document;
  }

  async read(
    documentId: string,
  ): Promise<{ bytes: Buffer; fileName: string; contentType: string }> {
    const document = await this.prisma.storedFile.findUniqueOrThrow({
      where: { id: documentId },
      select: { storageKey: true, fileName: true, contentType: true },
    });
    return {
      bytes: await this.storage.read(document.storageKey),
      fileName: document.fileName,
      contentType: document.contentType,
    };
  }
}
