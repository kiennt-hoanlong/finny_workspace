import {
  ADMIN_LIST_PAGE_SIZE,
  CATCH_UP_LAST_DAY,
  composePermissionCode,
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EAuditRejectionReason,
  EMisaExportNoticeCode,
  EPermissionAction,
  IMisaExport,
  IMisaExportCheck,
  IMisaExportInput,
  IMisaExportListQuery,
} from '@finny/shared';
import { HttpStatus, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { FileStorageService } from '../../storage/file-storage.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { IExcelFile } from './excel-response';
import { canExportMisa, JournalAccessService } from './journal-access.service';
import { MisaExportReaderService } from './misa-export-reader.service';
import { IMisaExportRequest, MisaExportWriterService } from './misa-export-writer.service';
import { misaExportErrors } from './misa-export.errors';
import { MISA_EXPORT_SELECT, toMisaExport } from './misa-export.view';

/** Who asks, and the route, for the log of a refusal. */
export interface IMisaRequest {
  user: IAuthUser;
  audit: IAuditContext;
  path: string;
}

/** Each other export of the company made meanwhile takes one: more than that is not a coincidence. */
const MAX_ATTEMPTS = 5;

/**
 * The screen fetches the file right after the export, which is logged already (catalogue 4.12).
 * Later, or by someone else, it is "tải lại" and has its own line (QT-89 k).
 */
const FIRST_DOWNLOAD_MS = 5 * 60_000;

/** Routes 4.9 to 4.12: the general journal of a period as a file for MISA (FIN-02 QT-89). */
@Injectable()
export class MisaExportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: JournalAccessService,
    private readonly reader: MisaExportReaderService,
    private readonly writer: MisaExportWriterService,
    private readonly storage: FileStorageService,
    private readonly auditLog: AuditLogService,
  ) {}

  /** Route 4.9: what an export would find. Nothing is made. */
  async check(request: IMisaRequest, input: IMisaExportInput): Promise<IMisaExportCheck> {
    const companyId = await this.assertMayExport(request);
    const { plan, period } = await this.reader.read(companyId, input);
    return {
      entryCount: plan.entryCount,
      lineCount: plan.lineCount,
      blockers: plan.blockers,
      // QT-89 o. The user is asked, and may go on.
      notices:
        period.endDate <= CATCH_UP_LAST_DAY ? [{ code: EMisaExportNoticeCode.CatchUpPeriod }] : [],
    };
  }

  /**
   * Route 4.10. Two people who export at once both get their export, one after the other: the
   * second file is made again, since it tells which export an entry was first in.
   */
  async create(
    request: IMisaRequest,
    input: IMisaExportInput,
    idempotencyKey: string | null,
  ): Promise<IMisaExport> {
    const { user, audit } = request;
    const companyId = await this.assertMayExport(request);
    const work: IMisaExportRequest = { companyId, userId: user.id, audit, input, idempotencyKey };
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
      // Also after a lost attempt: the export made meanwhile may be the one of this very key.
      const replay = await this.findMade(work);
      if (replay !== null) {
        return replay;
      }
      const reading = await this.reader.read(companyId, input);
      if (reading.plan.blockers.length > 0) {
        throw misaExportErrors.blocked(reading.plan.blockers);
      }
      const made = await this.writer.write(work, reading);
      if (made !== null) {
        return made;
      }
    }
    throw misaExportErrors.stale();
  }

  /** Route 4.11 (QT-89 k): newest first. */
  async list(
    user: IAuthUser,
    { page = 1, periodId }: IMisaExportListQuery,
  ): Promise<PaginatedResult<IMisaExport>> {
    const where: Prisma.MisaExportWhereInput = { companyId: workingCompanyOf(user), periodId };
    const [rows, total] = await Promise.all([
      this.prisma.misaExport.findMany({
        where,
        orderBy: { exportNo: 'desc' },
        skip: (page - 1) * ADMIN_LIST_PAGE_SIZE,
        take: ADMIN_LIST_PAGE_SIZE,
        select: MISA_EXPORT_SELECT,
      }),
      this.prisma.misaExport.count({ where }),
    ]);
    return new PaginatedResult(rows.map(toMisaExport), total, {
      page,
      limit: ADMIN_LIST_PAGE_SIZE,
    });
  }

  /** Route 4.12: the file as it was exported. */
  async openFile(request: IMisaRequest, id: string, now = new Date()): Promise<IExcelFile> {
    const { user, audit } = request;
    const companyId = await this.assertMayExport(request);
    const row = await this.prisma.misaExport.findFirst({
      where: { id, companyId },
      select: {
        exportNo: true,
        exportedById: true,
        exportedAt: true,
        storedFile: { select: { storageKey: true, fileName: true } },
      },
    });
    if (row === null) {
      throw misaExportErrors.notFound();
    }
    const { storageKey, fileName } = row.storedFile;
    const bytes = await this.storage.read(storageKey);
    const isFirstDownload =
      row.exportedById === user.id && now.getTime() - row.exportedAt.getTime() < FIRST_DOWNLOAD_MS;
    if (!isFirstDownload) {
      await this.prisma.$transaction((tx) =>
        this.auditLog.record(tx, audit, {
          action: EAuditAction.Export,
          objectType: EAuditObjectType.MisaExport,
          module: EAuditModule.Fin13,
          objectId: id,
          companyId,
          after: { exportNo: row.exportNo, fileName, downloadedAgain: true },
        }),
      );
    }
    return { fileName, bytes };
  }

  private async findMade({
    companyId,
    userId,
    idempotencyKey,
  }: IMisaExportRequest): Promise<IMisaExport | null> {
    if (idempotencyKey === null) {
      return null;
    }
    const row = await this.prisma.misaExport.findUnique({
      where: {
        companyId_exportedById_idempotencyKey: { companyId, exportedById: userId, idempotencyKey },
      },
      select: MISA_EXPORT_SELECT,
    });
    return row === null ? null : toMisaExport(row);
  }

  /**
   * What the guard does not check: it asks for "Xuất dữ liệu" of FIN-02 only (M-13). Refuses, and
   * logs the refusal as the guard does. Answers the working company.
   */
  private async assertMayExport({ user, audit, path }: IMisaRequest): Promise<string> {
    const companyId = workingCompanyOf(user);
    if (canExportMisa(await this.access.read(user.id, companyId))) {
      return companyId;
    }
    await this.auditLog.recordRejection(audit, {
      path,
      attempted: composePermissionCode(EAuditModule.Fin02, EPermissionAction.Export),
      reason: EAuditRejectionReason.MissingPermission,
      module: EAuditModule.Fin13,
    });
    throw new AppException(
      HttpStatus.FORBIDDEN,
      EApiErrorCode.PermissionDenied,
      'The file holds the whole journal, pay included, which you may not see',
    );
  }
}
