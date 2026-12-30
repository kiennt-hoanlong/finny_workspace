import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EAuditRejectionReason,
  EPermissionAction,
  EStoredFilePurpose,
  hasPermission,
  IUploadedStoredFile,
} from '@finny/shared';
import { BadRequestException, HttpStatus, Injectable, Logger } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { findDocumentRefusal, IDocumentCheckOptions } from '../../storage/document-check';
import { IUploadedFile, UploadedFilesService } from '../../storage/uploaded-files.service';
import { PermissionsService } from '../access-control/permissions.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { readUploadedFileName } from './upload-too-large.interceptor';

/**
 * What a route uploads for: the purpose of its files, the module whose writers may, and which files
 * it takes.
 */
export interface IUploadTarget extends IDocumentCheckOptions {
  purpose: EStoredFilePurpose;
  /** `null`: any signed-in user, the route that attaches the file checking its own module. */
  module: EAuditModule | null;
  /** Only a PDF or a photo that can be opened (FIN-02 mục 2.3 dòng 17). */
  isDocument?: boolean;
  /** Its files belong to no company: every one of them sees those of a partner (FIN-21 UC-05 step 5). */
  isShared?: boolean;
}

/**
 * The upload routes of FIN-02, FIN-03, FIN-21 and the reconciliation of FIN-13
 * (`POST /fiscal-years/attachments/upload`, `/cash-sources/attachments/upload`,
 * `/partners/attachments/upload`, `/approvals/attachments/upload`,
 * `/balance-reconciliation/attachments/upload`), on the FIN-13 model: a route a module, its files
 * kept for the working company, unless they are shared, and for its purpose, so a record takes only
 * files uploaded for it (FIN-21 QT-22).
 */
@Injectable()
export class FileUploadsService {
  private readonly logger = new Logger(FileUploadsService.name);

  constructor(
    private readonly files: UploadedFilesService,
    private readonly permissions: PermissionsService,
    private readonly auditLog: AuditLogService,
  ) {}

  async upload(
    user: IAuthUser,
    file: IUploadedFile | undefined,
    target: IUploadTarget,
    request: { context: IAuditContext; path: string },
  ): Promise<IUploadedStoredFile> {
    const fileName = file ? readUploadedFileName(file.originalname) : '';
    if (!file || fileName.trim() === '') {
      throw new BadRequestException('A named file is required');
    }
    if (target.module) {
      await this.assertMayWrite(user, target.module, request);
    }
    if (target.isDocument) {
      await this.assertDocument(fileName, file.buffer, target);
    }
    return this.files.upload(
      {
        uploadedById: user.id,
        companyId: target.isShared ? null : user.activeCompanyId,
        purpose: target.purpose,
      },
      { fileName, bytes: file.buffer },
    );
  }

  /**
   * MSG-CHUNG-28, 27: refused before it is kept anywhere. The routes of FIN-01 that keep their files
   * themselves ask it too.
   */
  async assertDocument(
    fileName: string,
    bytes: Buffer,
    options?: IDocumentCheckOptions,
  ): Promise<void> {
    let refusal: EApiErrorCode | null;
    try {
      refusal = await findDocumentRefusal(fileName, bytes, options);
    } catch (error) {
      this.logger.error({ err: error }, 'An uploaded file could not be checked');
      throw new AppException(
        HttpStatus.SERVICE_UNAVAILABLE,
        EApiErrorCode.UploadFileNotStored,
        'The file was not stored',
      );
    }
    if (refusal) {
      throw new AppException(HttpStatus.BAD_REQUEST, refusal, 'The file is not taken here', {
        mentions: [fileName],
      });
    }
  }

  /**
   * A file is uploaded for a form that creates or edits: the Create or the Update cell. The guard
   * checks one cell a route, so the choice of two is checked, and a refusal logged, here.
   */
  private async assertMayWrite(
    user: IAuthUser,
    module: EAuditModule,
    { context, path }: { context: IAuditContext; path: string },
  ): Promise<void> {
    const held = await this.permissions.findHeld(user.id, user.activeCompanyId);
    const { Create, Update } = EPermissionAction;
    if (hasPermission(held, module, Create) || hasPermission(held, module, Update)) {
      return;
    }
    await this.auditLog.recordRejection(context, {
      path,
      attempted: composePermissionCode(module, Create),
      reason: EAuditRejectionReason.MissingPermission,
      module,
    });
    throw new AppException(
      HttpStatus.FORBIDDEN,
      EApiErrorCode.PermissionDenied,
      'You do not have permission to do this',
    );
  }
}
