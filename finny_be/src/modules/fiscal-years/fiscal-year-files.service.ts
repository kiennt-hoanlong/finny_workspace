import { EFiscalYearFileKind } from '@finny/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { ReplacedFileOwnerType } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { FileStorageService } from '../../storage/file-storage.service';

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
 * The two files of a fiscal year (Bảng 4.3 rows 9 and 12), read through their year. They are
 * uploaded by `POST /fiscal-years/attachments/upload` and attached when the year is saved; one never attached
 * is removed by the 02:00 job, one taken off its year is kept.
 */
@Injectable()
export class FiscalYearFilesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: FileStorageService,
  ) {}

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

  /** QT-87 c: a statements file the year replaced, still downloadable ("Đã thay"). */
  async readReplaced(
    companyId: string,
    yearId: string,
    fileId: string,
  ): Promise<IFiscalYearFileContent> {
    const year = await this.prisma.fiscalYear.findFirst({
      where: { id: yearId, companyId },
      select: { id: true },
    });
    const replaced =
      year &&
      (await this.prisma.replacedFile.findFirst({
        where: { ownerType: ReplacedFileOwnerType.FISCAL_YEAR, ownerId: year.id, fileId },
        select: { file: { select: { storageKey: true, fileName: true, contentType: true } } },
      }));
    if (!replaced) {
      throw new NotFoundException('File not found');
    }
    return {
      bytes: await this.storage.read(replaced.file.storageKey),
      fileName: replaced.file.fileName,
      contentType: replaced.file.contentType,
    };
  }
}
