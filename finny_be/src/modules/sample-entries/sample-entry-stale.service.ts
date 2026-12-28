import { EApiErrorCode, EAuditObjectType } from '@finny/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { ISharedRecord, StaleRecordService } from '../access-control/stale-record.service';
import { findSampleEntryRow } from './sample-entry-reads.service';
import { sampleEntryRefusal } from './sample-entry.errors';
import { TSampleEntryRow } from './sample-entry.view';

type TClient = Prisma.TransactionClient;

const recordOf = (objectId: string): ISharedRecord => ({
  objectType: EAuditObjectType.SampleEntry,
  objectId,
});

/** FIN-02 mục 2.3 dòng 6: the entry a write is about, changed or deleted since it was read. */
@Injectable()
export class SampleEntryStaleService {
  constructor(private readonly staleRecords: StaleRecordService) {}

  /** The row to write; one deleted since names who deleted it (MSG-CHUNG-10). */
  async findForWrite(tx: TClient, id: string, context: IAuditContext): Promise<TSampleEntryRow> {
    try {
      return await findSampleEntryRow(tx, id);
    } catch (error) {
      if (!(error instanceof NotFoundException)) {
        throw error;
      }
      const removal = await this.staleRecords.describeRemoval(tx, recordOf(id), context);
      if (!removal) {
        throw error;
      }
      const { code } = removal.values;
      throw sampleEntryRefusal({
        code: EApiErrorCode.SampleEntryRemoved,
        mentions: [typeof code === 'string' ? code : '', ...removal.mentions],
      });
    }
  }

  /** Names who saved the entry since the form read it, and when (MSG-CHUNG-02, MSG-CHUNG-03). */
  async assertUnchanged(
    tx: TClient,
    row: TSampleEntryRow,
    expectedUpdatedAt: string,
    context: IAuditContext,
  ): Promise<void> {
    if (row.updatedAt.getTime() === Date.parse(expectedUpdatedAt)) {
      return;
    }
    const { isOwn, mentions } = await this.staleRecords.describeChange(
      tx,
      recordOf(row.id),
      row.updatedAt,
      context,
    );
    throw sampleEntryRefusal({
      code: isOwn ? EApiErrorCode.SampleEntryChangedByYou : EApiErrorCode.SampleEntryChanged,
      mentions: [row.code, ...mentions],
    });
  }
}
