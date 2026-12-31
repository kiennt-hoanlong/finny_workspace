import {
  composePermissionCode,
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EAuditRejectionReason,
  ECompanyStatus,
  EPermissionAction,
  hasPermission,
  ICompanyDetail,
  IUploadedStoredFile,
} from '@finny/shared';
import {
  BadRequestException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { fieldError, fieldsRejected } from '../../common/exceptions/fields-rejected';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { displayCompanyName } from '../../common/rules/company-name';
import { PrismaService } from '../../database/prisma.service';
import {
  COMPANY_EVIDENCE_FOLDER,
  FileStorageService,
  folderPrefix,
} from '../../storage/file-storage.service';
import { NEVER_ATTACHED_FILE_WHERE } from '../../storage/unattached-file';
import { IUploadedFile } from '../../storage/uploaded-files.service';
import { PermissionsService } from '../access-control/permissions.service';
import { RecordVersionsService } from '../access-control/record-versions.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { FileUploadsService } from '../files/file-uploads.service';
import { readUploadedFileName } from '../files/upload-too-large.interceptor';
import { ControlRecipientsService } from '../notifications/control-recipients.service';
import { ENotificationKind } from '../notifications/notification-kinds';
import { NotificationsService } from '../notifications/notifications.service';
import { UsersService } from '../users/users.service';
import { composeCompanyRecord } from './company-audit';
import { CompanyDirectoryService } from './company-directory.service';
import { IWriter } from './company-store';
import { companyRefusal } from './company.errors';

/**
 * New evidence files of "Được kiêm nhiệm" (FIN-01 UC 4.6, QT-36c). A file is uploaded first and
 * waits in `stored_files`; the save that takes it moves it to the evidences of the company, in its
 * transaction. One no save takes is removed by the 02:00 job, like any other upload.
 */
@Injectable()
export class CompanyEvidenceUploadsService {
  private readonly logger = new Logger(CompanyEvidenceUploadsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: FileStorageService,
    private readonly fileUploads: FileUploadsService,
    private readonly permissions: PermissionsService,
    private readonly users: UsersService,
    private readonly directory: CompanyDirectoryService,
    private readonly notifications: NotificationsService,
    private readonly controlRecipients: ControlRecipientsService,
    private readonly auditLog: AuditLogService,
    private readonly versions: RecordVersionsService,
  ) {}

  /** S1f: a file of another type is not kept; a storage that fails leaves no row. */
  async upload(
    user: IAuthUser,
    file: IUploadedFile | undefined,
    request: { audit: IAuditContext; path: string },
  ): Promise<IUploadedStoredFile> {
    await this.assertMayUpload(user, request);
    const fileName = file ? readUploadedFileName(file.originalname) : '';
    if (!file || fileName.trim() === '') {
      throw new BadRequestException('A named file is required');
    }
    await this.fileUploads.assertDocument(fileName, file.buffer);
    const stored = await this.prisma.storedFile.create({
      data: {
        storageKey: await this.store(file.buffer),
        fileName,
        contentType: 'application/octet-stream',
        sizeBytes: file.buffer.length,
        uploadedById: user.id,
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

  /** Edit flow, step 3: a new file for an active company that allows dual roles. */
  async add(
    user: IAuthUser,
    companyId: string,
    evidenceFileId: string,
    audit: IAuditContext,
  ): Promise<ICompanyDetail> {
    const { name: actor } = await this.users.findOne(user.id);
    const noticeIds = await this.prisma.serializable(async (tx) => {
      const company = await tx.company.findUnique({
        where: { id: companyId },
        select: {
          code: true,
          name: true,
          shortName: true,
          status: true,
          allowDualRoles: true,
          updatedAt: true,
        },
      });
      if (!company) {
        throw new NotFoundException('Company not found');
      }
      if (await this.isAttachedByCaller(tx, companyId, evidenceFileId, audit)) {
        return [];
      }
      if (company.status === ECompanyStatus.Inactive) {
        throw companyRefusal.inactive();
      }
      // The button shows only with the mark: someone took it off since the page was read.
      if (!company.allowDualRoles) {
        const record = composeCompanyRecord({ ...company, id: companyId });
        await this.versions.settleStale(tx, record, audit, false);
      }
      const { fileName } = await this.attach(tx, companyId, evidenceFileId, { user, audit });
      return this.recordNotice(tx, companyId, {
        actor,
        companyName: displayCompanyName(company),
        fileName,
      });
    });
    this.notifications.dispatchAll(noticeIds);
    return this.directory.findOne(user, companyId);
  }

  /**
   * The caller has given this very upload to the company already: the same button pressed twice
   * (FIN-01 mục 6 dòng 12). The upload is gone by then, so the log tells.
   */
  async isAttachedByCaller(
    tx: Prisma.TransactionClient,
    companyId: string,
    evidenceFileId: string,
    { actorId }: IAuditContext,
  ): Promise<boolean> {
    const lines = await tx.auditLog.count({
      where: {
        objectType: EAuditObjectType.CompanyDualRoleEvidence,
        action: EAuditAction.Create,
        companyId,
        actorId,
        after: { path: ['storedFileId'], equals: evidenceFileId },
      },
    });
    return actorId !== null && lines > 0;
  }

  /**
   * Moves an uploaded file to the evidences of the company, as the one in use; those before it are
   * kept (QT-36c g). Only the uploader takes it, once: the delete decides between two saves. The
   * row goes, not the bytes, which the evidence keeps under the same key.
   */
  async attach(
    tx: Prisma.TransactionClient,
    companyId: string,
    evidenceFileId: string,
    { user, audit }: Pick<IWriter, 'user' | 'audit'>,
  ): Promise<{ fileName: string }> {
    const where = {
      id: evidenceFileId,
      uploadedById: user.id,
      storageKey: { startsWith: folderPrefix(COMPANY_EVIDENCE_FOLDER) },
      ...NEVER_ATTACHED_FILE_WHERE,
    } satisfies Prisma.StoredFileWhereInput;
    const file = await tx.storedFile.findFirst({
      where,
      select: { storageKey: true, fileName: true, sizeBytes: true },
    });
    const { count } = await tx.storedFile.deleteMany({ where });
    if (!file || count === 0) {
      throw fieldsRejected([fieldError('evidenceFileId', EApiErrorCode.DualRoleEvidenceInvalid)]);
    }
    const { storageKey: fileKey, fileName, sizeBytes } = file;
    const evidence = await tx.companyDualRoleEvidence.create({
      data: { companyId, fileKey, fileName, sizeBytes, uploadedById: user.id },
      select: { id: true },
    });
    await this.auditLog.record(tx, audit, {
      action: EAuditAction.Create,
      objectType: EAuditObjectType.CompanyDualRoleEvidence,
      module: EAuditModule.Fin01,
      objectId: evidence.id,
      companyId,
      after: { fileName, sizeBytes, storedFileId: evidenceFileId },
    });
    return { fileName };
  }

  /** QT-36c c, Bảng 3.3a: the director of the company, else of the root company. */
  async recordNotice(
    tx: Prisma.TransactionClient,
    companyId: string,
    notice: { actor: string; companyName: string; fileName: string },
  ): Promise<string[]> {
    const recipients = await this.controlRecipients.findForCompanyChange(tx, companyId, []);
    return this.notifications.recordForAll(tx, recipients, {
      kind: ENotificationKind.DualRoleEvidenceUploadedControl,
      payload: { ...notice, at: new Date().toISOString() },
    });
  }

  private async store(bytes: Buffer): Promise<string> {
    try {
      return await this.storage.save(bytes, COMPANY_EVIDENCE_FOLDER);
    } catch (error) {
      this.logger.error({ err: error }, 'The file storage did not keep an evidence file');
      throw new AppException(
        HttpStatus.SERVICE_UNAVAILABLE,
        EApiErrorCode.UploadFileNotStored,
        'The file was not stored',
      );
    }
  }

  /**
   * QT-32: the administrator at the root company. A file is uploaded for the Add dialog or for an
   * edit, so either cell there will do; the guard checks one cell a route, hence the check here.
   */
  private async assertMayUpload(
    user: IAuthUser,
    { audit, path }: { audit: IAuditContext; path: string },
  ): Promise<void> {
    const module = EAuditModule.Fin01;
    const { Create, Update } = EPermissionAction;
    if (await this.permissions.isRootAdministrator(user.id)) {
      const held = await this.permissions.findHeldAtRoot(user.id);
      if (hasPermission(held, module, Create) || hasPermission(held, module, Update)) {
        return;
      }
    }
    await this.auditLog.recordRejection(audit, {
      path,
      attempted: composePermissionCode(module, Update),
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
