import {
  EApiErrorCode,
  EApprovalRequestKind,
  EAuditAction,
  EPermissionAction,
} from '@finny/shared';
import { Injectable, OnModuleInit } from '@nestjs/common';
import { Prisma, ReplacedFileOwnerType } from '@prisma/client';
import { z } from 'zod';
import { calendarDateOf } from '../../common/rules/calendar';
import { UploadedFilesService } from '../../storage/uploaded-files.service';
import { ApprovalHandlerRegistry, IStoredApproval } from '../approvals/approval-handlers';
import { AuditLogService } from '../audit-log/audit-log.service';
import { composeFiscalYearEntry } from './fiscal-year-audit';
import { fiscalYearRefusal } from './fiscal-year-errors';
import { isIssueDateValid } from './fiscal-year.rules';
import { fromDay, toDay } from './fiscal-year.view';

const dataSchema = z.object({ fsIssuedOn: z.iso.date(), fsFileId: z.string().nullable() });

const changeOf = (request: IStoredApproval) => dataSchema.parse(request.data);

/**
 * "Sửa ngày phát hành báo cáo tài chính" waiting for the CEO (FIN-02 UC 4.3 ngoại lệ 3c, QT-87 c).
 * Confirmed, the year takes the new date and file and keeps the old file as "Đã thay", still
 * downloadable; refused or withdrawn, the year never changed. The requester is told by the
 * approvals themselves (Bảng 3.1 dòng 17).
 */
@Injectable()
export class FsIssueDateApprovalHandler implements OnModuleInit {
  constructor(
    private readonly registry: ApprovalHandlerRegistry,
    private readonly auditLog: AuditLogService,
    private readonly files: UploadedFilesService,
  ) {}

  onModuleInit(): void {
    this.registry.register({
      kind: EApprovalRequestKind.FsIssueDateChange,
      requiredAction: EPermissionAction.Update,
      recheck: async (tx, request) => {
        const year = await this.findYear(tx, request);
        const { fsIssuedOn } = changeOf(request);
        return isIssueDateValid(fsIssuedOn, toDay(year.endDate), calendarDateOf(new Date()))
          ? null
          : fiscalYearRefusal.rule({ code: EApiErrorCode.FsIssuedOnInvalid, mentions: [] });
      },
      apply: async (tx, request, context) => {
        const year = await this.findYear(tx, request);
        const change = changeOf(request);
        const before = {
          fsIssuedOn: year.fsIssuedOn && toDay(year.fsIssuedOn),
          fsFileId: year.fsFileId,
        };
        await tx.fiscalYear.update({
          where: { id: year.id },
          data: { fsIssuedOn: fromDay(change.fsIssuedOn), fsFileId: change.fsFileId },
        });
        if (year.fsFileId !== null && year.fsFileId !== change.fsFileId) {
          await tx.replacedFile.create({
            data: {
              ownerType: ReplacedFileOwnerType.FISCAL_YEAR,
              ownerId: year.id,
              fileId: year.fsFileId,
              replacedById: request.requesterId,
            },
          });
        }
        await this.auditLog.record(
          tx,
          context,
          composeFiscalYearEntry(EAuditAction.Update, year, before, { ...change }),
        );
        return [];
      },
      // The new file was taken for the request only: refused or withdrawn, it is given back.
      discard: async (tx, request) => {
        await this.files.release(tx, await this.findNewFileIds(tx, request));
      },
      // The new file, while it is kept: one given back may be gone with the 02:00 job.
      findFileIds: async (tx, request) => {
        const { fsFileId } = changeOf(request);
        if (fsFileId === null) {
          return [];
        }
        const kept = await tx.storedFile.count({ where: { id: fsFileId } });
        return kept > 0 ? [fsFileId] : [];
      },
      findTargetId: (_tx, request) => Promise.resolve(request.targetKey),
    });
  }

  /** The file the request would put on the year, when it is not the one the year holds. */
  private async findNewFileIds(
    tx: Prisma.TransactionClient,
    request: IStoredApproval,
  ): Promise<string[]> {
    const { fsFileId } = changeOf(request);
    if (fsFileId === null) {
      return [];
    }
    const year = await tx.fiscalYear.findFirst({
      where: { id: request.targetKey },
      select: { fsFileId: true },
    });
    return year?.fsFileId === fsFileId ? [] : [fsFileId];
  }

  private async findYear(tx: Prisma.TransactionClient, request: IStoredApproval) {
    const year = await tx.fiscalYear.findFirst({
      where: { id: request.targetKey, companyId: request.companyId ?? '' },
      select: { id: true, companyId: true, endDate: true, fsIssuedOn: true, fsFileId: true },
    });
    if (!year) {
      throw fiscalYearRefusal.removed([]);
    }
    return year;
  }
}
