import { EApiErrorCode, IUploadedStoredFile, UPLOAD_FILE_NAME_MAX_LENGTH } from '@finny/shared';
import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppException } from '../../../common/exceptions/app.exception';
import { fieldError, fieldsRejected } from '../../../common/exceptions/fields-rejected';
import { PrismaService } from '../../../database/prisma.service';
import { BANK_DOCUMENT_FOLDER, FileStorageService } from '../../../storage/file-storage.service';
import { NEVER_ATTACHED_FILE_WHERE } from '../../../storage/unattached-file';
import { checkBankDocument, TBankDocumentCheck } from './bank-document.rules';

/** An uploaded file as multer hands it over, kept in memory. */
export interface IUploadedFile {
  originalname: string;
  size: number;
  buffer: Buffer;
}

/** Multer reads the name as latin1; browsers send it as UTF-8. */
const readFileName = (name: string): string =>
  Buffer.from(name, 'latin1').toString('utf8').slice(0, UPLOAD_FILE_NAME_MAX_LENGTH);

/** MSG-CHUNG-29: over 20 MB, with the answer of every upload route. */
export const documentTooLarge = (): AppException =>
  new AppException(
    HttpStatus.PAYLOAD_TOO_LARGE,
    EApiErrorCode.UploadFileTooLarge,
    'The file is over 20 MB',
  );

const documentNotStored = (): AppException =>
  new AppException(
    HttpStatus.SERVICE_UNAVAILABLE,
    EApiErrorCode.UploadFileNotStored,
    'The file was not stored',
  );

/**
 * The bank documents of payroll requests (QT-44.2 f): uploaded first, attached to one request when
 * it is sent. Only the uploader attaches it, once; one left unattached is removed at 02:00.
 */
@Injectable()
export class BankDocumentsService {
  private readonly logger = new Logger(BankDocumentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: FileStorageService,
  ) {}

  /**
   * Đ2h: a PDF or a photo of 20 MB at most, its name and its content agreeing, that opens without a
   * password. A storage that fails leaves no row, and the form keeps what was typed.
   */
  async upload(userId: string, file: IUploadedFile | undefined): Promise<IUploadedStoredFile> {
    if (!file) {
      throw fieldsRejected([fieldError('file', EApiErrorCode.BankDocumentRequired)]);
    }
    const fileName = readFileName(file.originalname);
    const checked = await this.check(fileName, file);
    if ('refusal' in checked) {
      throw checked.refusal === EApiErrorCode.UploadFileTooLarge
        ? documentTooLarge()
        : fieldsRejected([fieldError('file', checked.refusal)]);
    }
    const storageKey = await this.save(file.buffer);
    const stored = await this.prisma.storedFile.create({
      data: {
        storageKey,
        fileName,
        contentType: checked.contentType,
        sizeBytes: file.size,
        uploadedById: userId,
      },
      select: { id: true, fileName: true, sizeBytes: true },
    });
    return {
      storedFileId: stored.id,
      fileName: stored.fileName,
      byteSize: stored.sizeBytes,
      duplicateOf: null,
    };
  }

  /**
   * The document a request may take: the caller uploaded it and no request ever held it (R52).
   * `null` otherwise. Reading it changes nothing: `markAttached` takes it.
   */
  async findAttachable(
    tx: Prisma.TransactionClient,
    documentId: string,
    userId: string,
  ): Promise<{ id: string; fileName: string } | null> {
    return tx.storedFile.findFirst({
      where: { id: documentId, uploadedById: userId, ...NEVER_ATTACHED_FILE_WHERE },
      select: { id: true, fileName: true },
    });
  }

  /**
   * Marked for good in the transaction that writes the request: the 02:00 job removes only a file
   * no record ever took, and the unique index on the request's document stops a second request.
   */
  async markAttached(tx: Prisma.TransactionClient, documentId: string): Promise<void> {
    await tx.storedFile.updateMany({
      where: { id: documentId, ...NEVER_ATTACHED_FILE_WHERE },
      data: { attachedAt: new Date() },
    });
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

  private async save(bytes: Buffer): Promise<string> {
    try {
      return await this.storage.save(bytes, BANK_DOCUMENT_FOLDER);
    } catch (error) {
      this.logger.error({ err: error }, 'The file storage did not keep a bank document');
      throw documentNotStored();
    }
  }

  /** A check that breaks says nothing of the file: "Tải tệp không thành công" (MSG-CHUNG-31). */
  private async check(fileName: string, file: IUploadedFile): Promise<TBankDocumentCheck> {
    try {
      return await checkBankDocument(fileName, file.buffer, file.size);
    } catch (error) {
      this.logger.error({ err: error }, 'A bank document could not be checked');
      throw documentNotStored();
    }
  }
}
