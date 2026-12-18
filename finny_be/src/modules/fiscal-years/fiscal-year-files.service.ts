import { EFiscalYearFileKind } from '@finny/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { FileStorageService } from '../../storage/file-storage.service';
import { NEVER_ATTACHED_FILE_WHERE } from '../../storage/unattached-file';
import { fiscalYearRefusal } from './fiscal-year-errors';

const FILE_FIELDS = {
  [EFiscalYearFileKind.TaxNotice]: 'taxNoticeFile',
  [EFiscalYearFileKind.Statements]: 'fsFile',
} as const;

export interface IFiscalYearFileContent {
  bytes: Buffer;
  fileName: string;
  contentType: string;
}

/**
 * The two files of a fiscal year (Bảng 4.3 rows 9 and 12): uploaded by `POST /files`, attached when the year
 * is saved. Only the uploader attaches a file, once, to one record; one never attached is removed
 * by the 02:00 job, one taken off its year is kept.
 */
@Injectable()
export class FiscalYearFilesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: FileStorageService,
  ) {}

  /**
   * Takes the file for the year being saved: the caller uploaded it and no record ever held it.
   * One conditional update, which marks it attached for good.
   */
  async attach(tx: Prisma.TransactionClient, fileId: string, userId: string): Promise<void> {
    const { count } = await tx.storedFile.updateMany({
      where: { id: fileId, uploadedById: userId, ...NEVER_ATTACHED_FILE_WHERE },
      data: { attachedAt: new Date() },
    });
    if (count === 0) {
      throw fiscalYearRefusal.fileNotAttachable();
    }
  }

  /** A file of a year of the working company; a year of another company is not found. */
  async read(
    companyId: string,
    yearId: string,
    kind: EFiscalYearFileKind,
  ): Promise<IFiscalYearFileContent> {
    const file = { select: { storageKey: true, fileName: true, contentType: true } } as const;
    const year = await this.prisma.fiscalYear.findFirst({
      where: { id: yearId, companyId },
      select: { taxNoticeFile: file, fsFile: file },
    });
    const stored = year?.[FILE_FIELDS[kind]];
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
