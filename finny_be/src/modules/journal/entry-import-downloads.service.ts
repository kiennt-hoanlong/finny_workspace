import {
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EPermissionAction,
  IEntryImportChoices,
  IEntryImportErrorFile,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { UploadedFilesService } from '../../storage/uploaded-files.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { EntryImportCheckService } from './entry-import-check.service';
import { composeErrorFile } from './entry-import-error-file.rules';
import { EntryImportFileService } from './entry-import-file.service';
import { toSkippedDocument } from './entry-import-review.rules';
import { readSkippedDocuments } from './entry-import-saved.rules';
import { entryImportErrors } from './entry-import.errors';
import { toSkippedView } from './entry-import.view';
import { IExcelFile } from './excel-response';
import {
  IJournalAccess,
  IJournalRequest,
  JournalAccessService,
  seesPayroll,
} from './journal-access.service';

/**
 * What leaves Finny of a file of entries, for whoever may import or post: the file as sent, and the
 * rows of the documents left out ("Tải tệp lỗi"). Each time is logged (FIN-21, "Xuất").
 */
@Injectable()
export class EntryImportDownloadsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: JournalAccessService,
    private readonly storage: UploadedFilesService,
    private readonly files: EntryImportFileService,
    private readonly checks: EntryImportCheckService,
    private readonly auditLog: AuditLogService,
  ) {}

  async openFile(request: IJournalRequest, id: string): Promise<IExcelFile> {
    await this.assertMayDownload(request);
    const { storedFile } = await this.findImport(request, id);
    const { bytes } = await this.storage.read(storedFile.id);
    await this.log(request, { objectId: id, fileName: storedFile.fileName });
    return { fileName: storedFile.fileName, bytes };
  }

  /** The documents an import left out, their rows as the file has them. */
  async openErrorRows(request: IJournalRequest, id: string): Promise<IEntryImportErrorFile> {
    const access = await this.assertMayDownload(request);
    const { storedFile, skippedDocuments } = await this.findImport(request, id);
    const rows = await this.files.readRows(storedFile);
    await this.log(request, { objectId: id, fileName: storedFile.fileName });
    return composeErrorFile(
      storedFile.fileName,
      readSkippedDocuments(skippedDocuments).map((document) =>
        toSkippedView(document, { canSeePayroll: seesPayroll(access) }),
      ),
      rows,
    );
  }

  /**
   * The same on "màn hình kiểm". A document that only waits for an account is not left out yet, so
   * it is not in the file.
   */
  async openCheckErrorRows(
    request: IJournalRequest,
    checkId: string,
    choices: IEntryImportChoices,
  ): Promise<IEntryImportErrorFile> {
    const access = await this.assertMayDownload(request);
    const file = await this.files.findKept(workingCompanyOf(request.user), checkId);
    if (file.entryImportId !== null) {
      return this.openErrorRows(request, file.entryImportId);
    }
    const { documents, rows } = await this.checks.check(request, access, file, choices);
    await this.log(request, { objectId: checkId, fileName: file.fileName });
    return composeErrorFile(
      file.fileName,
      documents.filter(({ faults }) => faults.length > 0).map(toSkippedDocument),
      rows,
    );
  }

  private async assertMayDownload({ user, audit, path }: IJournalRequest): Promise<IJournalAccess> {
    const access = await this.access.read(user.id, workingCompanyOf(user));
    await this.access.assertAnyCell(
      access,
      [EPermissionAction.Create, EPermissionAction.Post],
      audit,
      path,
    );
    return access;
  }

  private async findImport({ user }: IJournalRequest, id: string) {
    const row = await this.prisma.entryImport.findFirst({
      where: { id, companyId: workingCompanyOf(user) },
      select: { skippedDocuments: true, storedFile: { select: { id: true, fileName: true } } },
    });
    if (row === null) {
      throw entryImportErrors.notFound();
    }
    return row;
  }

  private async log(
    { user, audit }: IJournalRequest,
    { objectId, fileName }: { objectId: string; fileName: string },
  ): Promise<void> {
    await this.prisma.$transaction((tx) =>
      this.auditLog.record(tx, audit, {
        action: EAuditAction.Export,
        objectType: EAuditObjectType.EntryImport,
        module: EAuditModule.Fin13,
        objectId,
        companyId: workingCompanyOf(user),
        after: { fileName },
      }),
    );
  }
}
