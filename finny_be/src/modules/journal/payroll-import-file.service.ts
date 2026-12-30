import { EApiErrorCode, EStoredFilePurpose, readFileExtension } from '@finny/shared';
import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import readXlsxFile from 'read-excel-file/node';
import { PrismaService } from '../../database/prisma.service';
import { FileStorageService } from '../../storage/file-storage.service';
import { UploadedFilesService } from '../../storage/uploaded-files.service';
import { isXlsxWhole } from '../../storage/workbook-check';
import { TSheetCell } from './payroll-import-cells';
import { IPayrollSheetRow, readPayrollSheet } from './payroll-import-file.rules';
import { payrollImportErrors } from './payroll-import.errors';

/** A file as the form sends it, its name read. */
export interface IPayrollFile {
  fileName: string;
  bytes: Buffer;
}

export interface IKeptPayrollFile {
  id: string;
  fileName: string;
}

type TPayrollSheet = { data: readonly (readonly TSheetCell[])[] };

/** The Excel files of the payroll imports (UC 4.16, QT-82 i): read, and kept with their import. */
@Injectable()
export class PayrollImportFileService {
  private readonly logger = new Logger(PayrollImportFileService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly files: UploadedFilesService,
    private readonly storage: FileStorageService,
  ) {}

  /** The rows of a file just sent; one that is not the template filled in is refused (2a). */
  async readSent({ fileName, bytes }: IPayrollFile): Promise<IPayrollSheetRow[]> {
    if (readFileExtension(fileName) !== 'xlsx') {
      throw payrollImportErrors.fileRefused(EApiErrorCode.UploadFileTypeNotAllowed, fileName);
    }
    const sheets = isXlsxWhole(bytes) ? await this.readSheets(bytes) : null;
    if (sheets === null) {
      throw payrollImportErrors.fileRefused(EApiErrorCode.UploadFileInvalid, fileName);
    }
    const { rows, issue } = readPayrollSheet(sheets);
    if (rows === null) {
      throw payrollImportErrors.fileInvalid(issue);
    }
    return rows;
  }

  /** The rows of the file an import was made of. */
  async readKept(storedFileId: string): Promise<IPayrollSheetRow[]> {
    const { bytes } = await this.files.read(storedFileId);
    const sheets = await this.readSheets(bytes);
    const rows = sheets === null ? null : readPayrollSheet(sheets).rows;
    if (rows === null) {
      // It was read when it was sent: it is not the file that is wrong now.
      throw new ServiceUnavailableException('The file cannot be read now');
    }
    return rows;
  }

  /** Kept without `attachedAt`: should this process die here, the 02:00 job removes it. */
  async keep(
    owner: { uploadedById: string; companyId: string },
    file: IPayrollFile,
  ): Promise<IKeptPayrollFile> {
    const { storedFileId, fileName } = await this.files.upload(
      { ...owner, purpose: EStoredFilePurpose.PayrollImport },
      file,
    );
    return { id: storedFileId, fileName };
  }

  /** Only a file no import holds: the answer of a commit can be lost on its way back. */
  async discard({ id }: IKeptPayrollFile): Promise<void> {
    try {
      const file = await this.prisma.storedFile.findUnique({
        where: { id },
        select: { storageKey: true },
      });
      const removed = await this.prisma.storedFile.deleteMany({ where: { id, attachedAt: null } });
      if (file !== null && removed.count > 0) {
        await this.storage.remove(file.storageKey);
      }
    } catch (error) {
      this.logger.warn(
        `File ${id} of a payroll import not made is left behind: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /**
   * `null` for bytes that are no workbook: the library throws in many ways on them, and all mean the
   * same here. It answers an empty cell for one Excel shows an error in, such as #N/A.
   */
  private async readSheets(bytes: Buffer): Promise<TPayrollSheet[] | null> {
    return readXlsxFile(bytes).catch(() => null);
  }
}
