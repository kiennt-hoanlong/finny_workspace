import { createHash } from 'node:crypto';
import {
  EApiErrorCode,
  EStoredFilePurpose,
  IStoredFileRef,
  IUploadedStoredFile,
  UPLOAD_FILE_MAX_BYTES,
} from '@finny/shared';
import { HttpStatus, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppException } from '../common/exceptions/app.exception';
import { PrismaService } from '../database/prisma.service';
import { FileStorageService } from './file-storage.service';
import { HELD_BY_NO_RECORD_WHERE, NEVER_ATTACHED_FILE_WHERE } from './unattached-file';

/** A file of any type is never given a type a browser would open as a page. */
const STORED_CONTENT_TYPE = 'application/octet-stream';

/** An uploaded file as multer hands it over, kept in memory. */
export interface IUploadedFile {
  originalname: string;
  size: number;
  buffer: Buffer;
}

/**
 * Who a file belongs to (FIN-13 model): its uploader, the working company and what it is for. A
 * record takes only a file with the same three.
 */
export interface IStoredFileOwner {
  uploadedById: string;
  companyId: string | null;
  purpose: EStoredFilePurpose;
}

export interface IStoredFileContent {
  bytes: Buffer;
  fileName: string;
  contentType: string;
}

/**
 * Files uploaded for a FIN-02 or FIN-21 form before it is saved (the documents of a fiscal year,
 * the confirmation of a cash source, the evidence of a request to the CEO). Only the uploader
 * attaches one, once, at its company and for its purpose; one never attached is removed by the
 * 02:00 job.
 */
@Injectable()
export class UploadedFilesService {
  private readonly logger = new Logger(UploadedFilesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: FileStorageService,
  ) {}

  /**
   * 3l, 3m: 20 MB at most; a storage that fails leaves no row, and the form keeps what was typed.
   * A file of the same content the company already keeps is named, not refused (FIN-21 QT-16).
   */
  async upload(
    owner: IStoredFileOwner,
    { fileName, bytes }: { fileName: string; bytes: Buffer },
  ): Promise<IUploadedStoredFile> {
    // Multer stops a larger file first; this keeps the rule should the limit move.
    if (bytes.length > UPLOAD_FILE_MAX_BYTES) {
      throw new AppException(
        HttpStatus.PAYLOAD_TOO_LARGE,
        EApiErrorCode.UploadFileTooLarge,
        'The file is over 20 MB',
      );
    }
    let storageKey: string;
    try {
      storageKey = await this.storage.save(bytes, owner.purpose);
    } catch (error) {
      this.logger.error({ err: error }, 'The file storage did not keep an upload');
      throw new AppException(
        HttpStatus.SERVICE_UNAVAILABLE,
        EApiErrorCode.UploadFileNotStored,
        'The file was not stored',
      );
    }
    const contentHash = createHash('sha256').update(bytes).digest('hex');
    const stored = await this.prisma.storedFile.create({
      data: {
        storageKey,
        fileName,
        contentType: STORED_CONTENT_TYPE,
        sizeBytes: bytes.length,
        uploadedById: owner.uploadedById,
        companyId: owner.companyId,
        purpose: owner.purpose,
        contentHash,
      },
      select: { id: true, fileName: true, sizeBytes: true },
    });
    const duplicate = await this.prisma.storedFile.findFirst({
      where: { companyId: owner.companyId, contentHash, id: { not: stored.id } },
      select: { id: true, fileName: true },
      orderBy: { uploadedAt: 'asc' },
    });
    return {
      storedFileId: stored.id,
      fileName: stored.fileName,
      byteSize: stored.sizeBytes,
      duplicateOf: duplicate && { storedFileId: duplicate.id, fileName: duplicate.fileName },
    };
  }

  /**
   * Takes the files for the record being saved: the caller uploaded each at the record's company
   * for its purpose, and no record ever held it. One conditional update; `false` when any of them
   * cannot be taken.
   */
  async attach(
    tx: Prisma.TransactionClient,
    fileIds: readonly string[],
    owner: IStoredFileOwner,
  ): Promise<boolean> {
    if (fileIds.length === 0) {
      return true;
    }
    const { count } = await tx.storedFile.updateMany({
      where: {
        id: { in: [...fileIds] },
        uploadedById: owner.uploadedById,
        companyId: owner.companyId,
        purpose: owner.purpose,
        ...NEVER_ATTACHED_FILE_WHERE,
      },
      data: { attachedAt: new Date() },
    });
    return count === new Set(fileIds).size;
  }

  /**
   * Gives back files taken for something that will never hold them (a request refused or
   * withdrawn): attached no more, and held by no record, they go with the 02:00 job.
   */
  async release(tx: Prisma.TransactionClient, fileIds: readonly string[]): Promise<void> {
    if (fileIds.length === 0) {
      return;
    }
    await tx.storedFile.updateMany({
      where: { id: { in: [...fileIds] }, ...HELD_BY_NO_RECORD_WHERE },
      data: { attachedAt: null },
    });
  }

  async findRefs(
    client: Prisma.TransactionClient,
    ids: readonly string[],
  ): Promise<IStoredFileRef[]> {
    return client.storedFile.findMany({
      where: { id: { in: [...ids] } },
      select: { id: true, fileName: true, sizeBytes: true },
      orderBy: { uploadedAt: 'asc' },
    });
  }

  async read(fileId: string): Promise<IStoredFileContent> {
    const stored = await this.prisma.storedFile.findUnique({
      where: { id: fileId },
      select: { storageKey: true, fileName: true, contentType: true },
    });
    if (!stored) {
      throw new NotFoundException('File not found');
    }
    return {
      bytes: await this.storage.read(stored.storageKey),
      fileName: stored.fileName,
      contentType: stored.contentType,
    };
  }
}
