import { isDeepStrictEqual } from 'node:util';
import {
  EApiErrorCode,
  EApprovalRequestKind,
  EApprovalTargetType,
  EAuditObjectType,
  IApprovalSendInput,
} from '@finny/shared';
import { HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { CashSourceStatus, Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import {
  IVersionedRecord,
  readLoggedText,
  RecordVersionsService,
  TWriteVerdict,
} from '../access-control/record-versions.service';
import { ApprovalsService } from '../approvals/approvals.service';
import { CashSourceReadsService } from './cash-source-reads.service';
import { TCashSourceRow } from './cash-source.view';

type TClient = Prisma.TransactionClient;

/** A request about a source, as the caller sends it. */
export interface ISourceRequest extends IApprovalSendInput {
  kind: EApprovalRequestKind;
  data: Record<string, unknown>;
  requesterId: string;
}

const notFound = (): NotFoundException => new NotFoundException('Cash source not found');

/** As the log names it. */
const versionOf = (row: TCashSourceRow): IVersionedRecord => ({
  objectType: EAuditObjectType.CashSource,
  objectId: row.id,
  companyId: row.companyId,
  names: [row.code],
  updatedAt: row.updatedAt,
});

/**
 * Whether a cash source is still as the caller read it (FIN-01 mục 6 dòng 7 and 12). A request that
 * waits for the CEO leaves the source and its version as they are; the decision moves both.
 */
@Injectable()
export class CashSourceVersionsService {
  constructor(
    private readonly versions: RecordVersionsService,
    private readonly reads: CashSourceReadsService,
    private readonly approvals: ApprovalsService,
  ) {}

  /** The source a write is about; one deleted names who deleted it. */
  async findForWrite(
    tx: TClient,
    companyId: string,
    id: string,
    context: IAuditContext,
  ): Promise<TCashSourceRow> {
    const row = await this.reads.findRowIfAny(tx, companyId, id);
    if (!row) {
      await this.settleMissing(tx, companyId, id, context, false);
      throw notFound();
    }
    return row;
  }

  /** The source to delete; `null` when the caller deleted it already. */
  async findForDelete(
    tx: TClient,
    companyId: string,
    id: string,
    context: IAuditContext,
  ): Promise<TCashSourceRow | null> {
    const row = await this.reads.findRowIfAny(tx, companyId, id);
    if (!row && !(await this.settleMissing(tx, companyId, id, context, true))) {
      throw notFound();
    }
    return row;
  }

  assertFresh(
    tx: TClient,
    row: TCashSourceRow,
    expectedUpdatedAt: string,
    context: IAuditContext,
    isSameAsSent = false,
  ): Promise<TWriteVerdict> {
    return this.versions.assertFresh(tx, versionOf(row), expectedUpdatedAt, context, isSameAsSent);
  }

  /**
   * Before a stop or a restart is asked for. One the CEO carried out meanwhile is told as done
   * (dòng 12), to the requester too: nothing they send again would wait.
   */
  async assertMovable(
    tx: TClient,
    row: TCashSourceRow,
    to: CashSourceStatus,
    expectedUpdatedAt: string,
    context: IAuditContext,
  ): Promise<void> {
    if (row.status === to) {
      throw new AppException(
        HttpStatus.CONFLICT,
        EApiErrorCode.CashSourceStatusChanged,
        'The cash source has that status already',
        { mentions: [row.code] },
      );
    }
    await this.assertFresh(tx, row, expectedUpdatedAt, context);
  }

  /**
   * The very request the caller already sent still waits: the same change with the same reason and
   * files. Another reason is another request, which the CEO would not read: it is refused (1a).
   */
  async isSentAgain(tx: TClient, sourceId: string, request: ISourceRequest): Promise<boolean> {
    const pending = await this.approvals.findPending(tx, EApprovalTargetType.CashSource, [
      sourceId,
    ]);
    return pending.some(
      ({ kind, requesterId, reason, evidenceFileIds, data }) =>
        kind === request.kind &&
        requesterId === request.requesterId &&
        reason === request.reason.trim() &&
        isDeepStrictEqual(evidenceFileIds, request.evidenceFileIds ?? []) &&
        isDeepStrictEqual(data, request.data),
    );
  }

  private settleMissing(
    tx: TClient,
    companyId: string,
    id: string,
    context: IAuditContext,
    isDelete: boolean,
  ): Promise<'repeat' | null> {
    return this.versions.settleMissing(
      tx,
      { objectType: EAuditObjectType.CashSource, objectId: id, companyId },
      context,
      { isDelete, namesOf: (removal) => [readLoggedText(removal, 'code')] },
    );
  }
}
