import {
  EApiErrorCode,
  EAuditAction,
  EAuditObjectType,
  ICashFlowMapping,
  ICashFlowMappingInput,
  IUpdateCashFlowMappingInput,
} from '@finny/shared';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { PrismaService } from '../../database/prisma.service';
import { ISharedRecord, StaleRecordService } from '../access-control/stale-record.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { fromDirectionColumn, toDirectionColumn } from './cash-flow-direction';
import { CashFlowMappingFactsService } from './cash-flow-mapping-facts.service';
import { CashFlowMappingReadsService } from './cash-flow-mapping-reads.service';
import {
  cashFlowMappingRefusal,
  composeMappingEntry,
  isMappingKeyViolation,
} from './cash-flow-mapping.errors';
import {
  findMappingConflict,
  findMappingDeleteConflict,
  IMappingConflict,
  isMappingKeyKept,
  nameMapping,
} from './cash-flow-mapping.rules';
import {
  CASH_FLOW_MAPPING_SELECT,
  composeMappingValues,
  TCashFlowMappingRow,
} from './cash-flow-mapping.view';

type TClient = Prisma.TransactionClient;

const refuse = (conflict: IMappingConflict | null): void => {
  if (conflict) {
    throw cashFlowMappingRefusal(conflict);
  }
};

const recordOf = (objectId: string): ISharedRecord => ({
  objectType: EAuditObjectType.CashFlowMapping,
  objectId,
});

const nameOf = (row: TCashFlowMappingRow): string[] =>
  nameMapping(
    fromDirectionColumn(row.direction),
    row.contraAccount.code,
    row.sampleEntry?.code ?? null,
  );

/**
 * "Thêm dòng", "Sửa" and "Xóa" (UC 4.19 bước 4 đến 7). Each is one serializable transaction. Whoever
 * saves a row first keeps it: a later save or delete made from an older reading changes nothing. The
 * unique index settles two rows of one key added at once (E32).
 */
@Injectable()
export class CashFlowMappingWritesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLog: AuditLogService,
    private readonly staleRecords: StaleRecordService,
    private readonly facts: CashFlowMappingFactsService,
    private readonly reads: CashFlowMappingReadsService,
  ) {}

  /** Bước 5: marked Tự thêm. */
  async create(input: ICashFlowMappingInput, context: IAuditContext): Promise<ICashFlowMapping> {
    const id = await this.saving(input, async (tx) => {
      const data = await this.composeData(tx, input, null);
      const created = await tx.cashFlowMapping.create({
        data: { ...data, isSeeded: false, updatedById: context.actorId },
        select: CASH_FLOW_MAPPING_SELECT,
      });
      await this.auditLog.record(
        tx,
        context,
        composeMappingEntry(EAuditAction.Create, created.id, null, composeMappingValues(created)),
      );
      return created.id;
    });
    return this.reads.findOne(id);
  }

  /** Bước 6: a preloaded row changes its line of B03 only, an added one every field. */
  async update(
    id: string,
    { expectedUpdatedAt, ...input }: IUpdateCashFlowMappingInput,
    context: IAuditContext,
  ): Promise<ICashFlowMapping> {
    await this.saving(input, async (tx) => {
      const row = await this.findFresh(tx, id, expectedUpdatedAt, context);
      const key = { ...row, direction: fromDirectionColumn(row.direction) };
      if (row.isSeeded && !isMappingKeyKept(key, input)) {
        refuse({ code: EApiErrorCode.CashFlowMappingLocked, mentions: [] });
      }
      const data = await this.composeData(tx, input, row);
      const { count } = await tx.cashFlowMapping.updateMany({
        where: { id, updatedAt: new Date(expectedUpdatedAt) },
        data: { ...data, updatedById: context.actorId },
      });
      if (count === 0) {
        throw await this.composeStaleRefusal(tx, row, context);
      }
      const saved = await tx.cashFlowMapping.findUniqueOrThrow({
        where: { id },
        select: CASH_FLOW_MAPPING_SELECT,
      });
      await this.auditLog.record(
        tx,
        context,
        composeMappingEntry(
          EAuditAction.Update,
          id,
          composeMappingValues(row),
          composeMappingValues(saved),
        ),
      );
    });
    return this.reads.findOne(id);
  }

  /** Bước 7, 7a: the cash lines already posted keep their line of B03 (QT-90 f). */
  async remove(id: string, expectedUpdatedAt: string, context: IAuditContext): Promise<void> {
    await this.prisma.serializable(async (tx) => {
      const row = await this.findRow(tx, id, context);
      refuse(findMappingDeleteConflict(row));
      const { count } = await tx.cashFlowMapping.deleteMany({
        where: { id, isSeeded: false, updatedAt: new Date(expectedUpdatedAt) },
      });
      if (count === 0) {
        throw await this.composeStaleRefusal(tx, row, context);
      }
      await this.auditLog.record(
        tx,
        context,
        composeMappingEntry(EAuditAction.Delete, id, composeMappingValues(row), null),
      );
    });
  }

  private async saving<T>(
    input: ICashFlowMappingInput,
    work: (tx: TClient) => Promise<T>,
  ): Promise<T> {
    try {
      return await this.prisma.serializable(work);
    } catch (error) {
      if (!isMappingKeyViolation(error)) throw error;
      throw cashFlowMappingRefusal({
        code: EApiErrorCode.CashFlowMappingTaken,
        mentions: await this.facts.nameInput(input),
      });
    }
  }

  /** The columns of a row, once 5a to 5e let it through. */
  private async composeData(
    tx: TClient,
    input: ICashFlowMappingInput,
    current: TCashFlowMappingRow | null,
  ) {
    refuse(findMappingConflict(await this.facts.read(tx, input, current)));
    const { direction, contraAccountId } = input;
    if (direction === null || contraAccountId === null) {
      throw new BadRequestException('A direction and an account are required');
    }
    return {
      direction: toDirectionColumn(direction),
      contraAccountId,
      sampleEntryId: input.sampleEntryId,
      reportLineId: input.isExcluded ? null : input.indicatorId,
      isExcluded: input.isExcluded,
    };
  }

  /** The row to write; one deleted since names who deleted it (MSG-CHUNG-10). */
  private async findRow(
    tx: TClient,
    id: string,
    context: IAuditContext,
  ): Promise<TCashFlowMappingRow> {
    const row = await tx.cashFlowMapping.findUnique({
      where: { id },
      select: CASH_FLOW_MAPPING_SELECT,
    });
    if (row) return row;
    const removal = await this.staleRecords.describeRemoval(tx, recordOf(id), context);
    if (!removal) {
      throw new NotFoundException('Cash flow mapping not found');
    }
    const { direction, contraAccountCode, sampleEntryCode } = removal.values;
    throw cashFlowMappingRefusal({
      code: EApiErrorCode.CashFlowMappingRemoved,
      mentions: [
        ...[direction, contraAccountCode, sampleEntryCode].map((value) =>
          typeof value === 'string' ? value : '',
        ),
        ...removal.mentions,
      ],
    });
  }

  /** `findRow`, refused when someone saved it since the form read it (2.3 dòng 6). */
  private async findFresh(
    tx: TClient,
    id: string,
    expectedUpdatedAt: string,
    context: IAuditContext,
  ): Promise<TCashFlowMappingRow> {
    const row = await this.findRow(tx, id, context);
    if (row.updatedAt.getTime() !== Date.parse(expectedUpdatedAt)) {
      throw await this.composeStaleRefusal(tx, row, context);
    }
    return row;
  }

  private async composeStaleRefusal(tx: TClient, row: TCashFlowMappingRow, context: IAuditContext) {
    const { isOwn, mentions } = await this.staleRecords.describeChange(
      tx,
      recordOf(row.id),
      row.updatedAt,
      context,
    );
    return cashFlowMappingRefusal({
      code: isOwn
        ? EApiErrorCode.CashFlowMappingChangedByYou
        : EApiErrorCode.CashFlowMappingChanged,
      mentions: [...nameOf(row), ...mentions],
    });
  }
}
