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
import { BadRequestException, HttpStatus, Injectable } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { IUploadedFile, UploadedFilesService } from '../../storage/uploaded-files.service';
import { PermissionsService } from '../access-control/permissions.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { readUploadedFileName } from './upload-too-large.interceptor';

/** What a route uploads for: the purpose of its files, and the module whose writers may. */
export interface IUploadTarget {
  purpose: EStoredFilePurpose;
  /** `null`: any signed-in user, the route that attaches the file checking its own module. */
  module: EAuditModule | null;
}

/**
 * The upload routes of FIN-02 and FIN-21 (`POST /fiscal-years/attachments/upload`,
 * `/cash-sources/attachments/upload`, `/approvals/attachments/upload`), on the FIN-13 model: a route a module, its files kept for the working
 * company and for its purpose, so a record takes only files uploaded for it (FIN-21 QT-22).
 */
@Injectable()
export class FileUploadsService {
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
    return this.files.upload(
      { uploadedById: user.id, companyId: user.activeCompanyId, purpose: target.purpose },
      { fileName, bytes: file.buffer },
    );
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
