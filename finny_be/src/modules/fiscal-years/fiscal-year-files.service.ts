import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EAuditRejectionReason,
  EFiscalYearFileKind,
  EPermissionAction,
  FISCAL_YEAR_FILE_MAX_BYTES,
  hasPermission,
  IFiscalYearFile,
  IUploadFiscalYearFileInput,
} from '@finny/shared';
import { HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { FileStorageService } from '../../storage/file-storage.service';
import { NEVER_ATTACHED_FILE_WHERE } from '../../storage/unattached-file';
import { PermissionsService } from '../access-control/permissions.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { fiscalYearRefusal } from './fiscal-year-errors';

const { Fin02 } = EAuditModule;

/** A file of any type is never given a type a browser would open as a page. */
const STORED_CONTENT_TYPE = 'application/octet-stream';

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
 * The two files of a fiscal year (Bảng 4.3 rows 9 and 12): uploaded first, attached when the year
 * is saved. Only the uploader attaches a file, once, to one record; one never attached is removed
 * by the 02:00 job, one taken off its year is kept.
 */
@Injectable()
export class FiscalYearFilesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: FileStorageService,
    private readonly permissions: PermissionsService,
    private readonly auditLog: AuditLogService,
  ) {}

  /**
   * 5g, 3e: 20 MB at most. The bytes go to the storage before the row is written, so a storage
   * that fails leaves nothing behind.
   */
  async upload(
    user: IAuthUser,
    { fileName, contentBase64 }: IUploadFiscalYearFileInput,
    context: IAuditContext,
    path: string,
  ): Promise<IFiscalYearFile> {
    await this.assertMayUpload(user, context, path);
    const bytes = Buffer.from(contentBase64, 'base64');
    if (bytes.length > FISCAL_YEAR_FILE_MAX_BYTES) {
      throw fiscalYearRefusal.fileTooLarge();
    }
    const storageKey = await this.storage.save(bytes);
    return this.prisma.storedFile.create({
      data: {
        storageKey,
        fileName,
        contentType: STORED_CONTENT_TYPE,
        sizeBytes: bytes.length,
        uploadedById: user.id,
      },
      select: { id: true, fileName: true, sizeBytes: true },
    });
  }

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

  /**
   * A file is uploaded for the form that opens a year or the one that edits it: the Create or the
   * Update cell. The guard checks one cell a route, so the choice of two is checked, and a
   * refusal logged, here.
   */
  private async assertMayUpload(
    user: IAuthUser,
    context: IAuditContext,
    path: string,
  ): Promise<void> {
    const held = await this.permissions.findHeld(user.id, user.activeCompanyId);
    const { Create, Update } = EPermissionAction;
    if (hasPermission(held, Fin02, Create) || hasPermission(held, Fin02, Update)) {
      return;
    }
    await this.auditLog.recordRejection(context, {
      path,
      attempted: composePermissionCode(Fin02, Create),
      reason: EAuditRejectionReason.MissingPermission,
      module: Fin02,
    });
    throw new AppException(
      HttpStatus.FORBIDDEN,
      EApiErrorCode.PermissionDenied,
      'You do not have permission to do this',
    );
  }
}
