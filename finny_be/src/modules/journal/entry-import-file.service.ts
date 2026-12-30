import {
  EApiErrorCode,
  ENTRY_IMPORT_FILE_FIELD,
  EStoredFilePurpose,
  IEntryImportCheckRef,
  readFileExtension,
} from '@finny/shared';
import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { fieldError, fieldsRejected } from '../../common/exceptions/fields-rejected';
import { PrismaService } from '../../database/prisma.service';
import {
  IStoredFileOwner,
  IUploadedFile,
  UploadedFilesService,
} from '../../storage/uploaded-files.service';
import { isXlsxWhole } from '../../storage/workbook-check';
import { readWorkbook, TWorkbookReading } from '../../storage/workbook-reader';
import { readUploadedFileName } from '../files/upload-too-large.interceptor';
import {
  ENTRY_IMPORT_ROWS_READ,
  IEntryImportRow,
  readEntryImportRows,
} from './entry-import-file.rules';
import { entryImportErrors } from './entry-import.errors';

/** A file kept to be checked. */
export interface IKeptEntryFile extends IEntryImportCheckRef {
  uploadedById: string;
  /** The import made of it, once there is one. */
  entryImportId: string | null;
}

/**
 * The files of "Nhập bút toán nhập bù" (UC 4.17). A file that can be read is kept as sent, for its
 * company; until an import is made of it, it goes with the 02:00 job a day later. Its rows are read
 * again from it each time: what the page shows and what is saved both come from the file kept, never
 * from the browser.
 */
@Injectable()
export class EntryImportFileService {
  private readonly logger = new Logger(EntryImportFileService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly files: UploadedFilesService,
  ) {}

  /** 1b, 2a: a file nothing can be read from is refused, and kept nowhere. */
  async keep(
    owner: Omit<IStoredFileOwner, 'purpose'>,
    file: IUploadedFile | undefined,
  ): Promise<IEntryImportCheckRef> {
    const fileName = file ? readUploadedFileName(file.originalname) : '';
    if (!file || fileName.trim() === '') {
      throw fieldsRejected([fieldError(ENTRY_IMPORT_FILE_FIELD, EApiErrorCode.FieldRequired)]);
    }
    await this.assertReadable(fileName, file.buffer);
    const { storedFileId } = await this.files.upload(
      { ...owner, purpose: EStoredFilePurpose.EntryImport },
      { fileName, bytes: file.buffer },
    );
    return { id: storedFileId, fileName };
  }

  /** The file of a check of the company, whoever sent it. */
  async findKept(companyId: string, checkId: string): Promise<IKeptEntryFile> {
    const file = await this.prisma.storedFile.findFirst({
      where: { id: checkId, companyId, purpose: EStoredFilePurpose.EntryImport },
      select: {
        id: true,
        fileName: true,
        uploadedById: true,
        attachedAt: true,
        entryImports: { select: { id: true } },
      },
    });
    const entryImportId = file?.entryImports[0]?.id ?? null;
    // Taken once and held by no import: the import was deleted, and the file is to be sent again.
    if (file === null || (file.attachedAt !== null && entryImportId === null)) {
      throw entryImportErrors.checkNotFound();
    }
    return { id: file.id, fileName: file.fileName, uploadedById: file.uploadedById, entryImportId };
  }

  async readRows({ id }: IEntryImportCheckRef): Promise<IEntryImportRow[]> {
    const { bytes } = await this.files.read(id);
    const reading = await this.read(bytes);
    const rows = reading?.sheets ? readEntryImportRows(reading.sheets).rows : null;
    if (rows === null) {
      // It was read when it was sent: it is not the file that is wrong now.
      throw new ServiceUnavailableException('The file cannot be read now');
    }
    return rows;
  }

  private async assertReadable(fileName: string, bytes: Buffer): Promise<void> {
    if (readFileExtension(fileName) !== 'xlsx') {
      throw entryImportErrors.fileRefused(EApiErrorCode.UploadFileTypeNotAllowed, fileName);
    }
    const reading = isXlsxWhole(bytes) ? await this.read(bytes) : { sheets: null };
    if (reading === null) {
      throw entryImportErrors.fileNotRead();
    }
    if (reading.sheets === null) {
      throw entryImportErrors.fileRefused(EApiErrorCode.UploadFileInvalid, fileName);
    }
    const { issue } = readEntryImportRows(reading.sheets);
    if (issue !== null) {
      throw entryImportErrors.fileInvalid(issue);
    }
  }

  /** `null` when the file could not be looked at, which says nothing of it. */
  private async read(bytes: Buffer): Promise<TWorkbookReading | null> {
    try {
      return await readWorkbook(bytes, { maxFilledRows: ENTRY_IMPORT_ROWS_READ });
    } catch (error) {
      this.logger.error({ err: error }, 'A file of catch-up entries could not be read');
      return null;
    }
  }
}
