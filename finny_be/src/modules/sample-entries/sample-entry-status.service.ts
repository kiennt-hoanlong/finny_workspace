import { EApiErrorCode, EAuditAction, ECatalogStatus, ISampleEntry } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { isForeignKeyViolation } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { SampleEntryReadsService } from './sample-entry-reads.service';
import { SampleEntryStaleService } from './sample-entry-stale.service';
import { composeSampleEntryEntry, sampleEntryRefusal } from './sample-entry.errors';
import { findDeleteConflict, findStatusConflict, ISampleEntryConflict } from './sample-entry.rules';
import { composeSampleEntryValues, isUsedRow } from './sample-entry.view';

const { Active, Inactive } = ECatalogStatus;

const refuse = (conflict: ISampleEntryConflict | null): void => {
  if (conflict) {
    throw sampleEntryRefusal(conflict);
  }
};

/**
 * "Ngừng dùng", "Dùng lại" and "Xóa" (UC 4.11, luồng ngừng dùng và xóa). A stopped entry leaves
 * the suggestions of FIN-13, which read only active ones (QT-02 b).
 */
@Injectable()
export class SampleEntryStatusService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLog: AuditLogService,
    private readonly reads: SampleEntryReadsService,
    private readonly stale: SampleEntryStaleService,
  ) {}

  /** Bước 1, after the question of QT-93 d. */
  deactivate(id: string, context: IAuditContext): Promise<ISampleEntry> {
    return this.move(id, Active, Inactive, context);
  }

  /** Bước 1: no question first. */
  reactivate(id: string, context: IAuditContext): Promise<ISampleEntry> {
    return this.move(id, Inactive, Active, context);
  }

  /** Bước 2, 2a, 2b. A use written in between is settled by the foreign keys. */
  async remove(id: string, context: IAuditContext): Promise<void> {
    try {
      await this.prisma.serializable(async (tx) => {
        const row = await this.stale.findForWrite(tx, id, context);
        refuse(findDeleteConflict({ isSeeded: row.isSeeded, isUsed: isUsedRow(row) }));
        await tx.sampleEntry.delete({ where: { id } });
        await this.auditLog.record(
          tx,
          context,
          composeSampleEntryEntry(EAuditAction.Delete, id, composeSampleEntryValues(row), null),
        );
      });
    } catch (error) {
      if (isForeignKeyViolation(error, '_fkey')) {
        throw sampleEntryRefusal({ code: EApiErrorCode.SampleEntryInUse, mentions: [] });
      }
      throw error;
    }
  }

  /** QT-93 e: a second command finds the entry moved and changes nothing. */
  private async move(
    id: string,
    from: ECatalogStatus,
    to: ECatalogStatus,
    context: IAuditContext,
  ): Promise<ISampleEntry> {
    await this.prisma.serializable(async (tx) => {
      const row = await this.stale.findForWrite(tx, id, context);
      refuse(findStatusConflict(row.code, row.status, from));
      await tx.sampleEntry.update({ where: { id }, data: { status: to } });
      await this.auditLog.record(
        tx,
        context,
        composeSampleEntryEntry(EAuditAction.Update, id, { status: from }, { status: to }),
      );
    });
    return this.reads.findOne(id);
  }
}
