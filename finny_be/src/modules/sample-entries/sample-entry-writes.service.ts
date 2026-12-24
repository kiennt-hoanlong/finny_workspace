import {
  EApiErrorCode,
  EAuditAction,
  EAuditObjectType,
  ECatalogStatus,
  ISampleEntry,
  ISampleEntryInput,
  IUpdateSampleEntryInput,
} from '@finny/shared';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { PrismaService } from '../../database/prisma.service';
import { PermissionsService } from '../access-control/permissions.service';
import { AccountLinksService } from '../accounts/account-links.service';
import { AuditLogService, ILastChange } from '../audit-log/audit-log.service';
import { describeChangeActor } from '../audit-log/change-actor';
import { ExpenseItemReadsService } from '../expense-items/expense-item-reads.service';
import { VoucherTypeReadsService } from '../voucher-types/voucher-type-reads.service';
import { findSampleEntryRow, SampleEntryReadsService } from './sample-entry-reads.service';
import {
  composeSampleEntryEntry,
  sampleEntryRefusal,
  toSampleEntryWriteError,
} from './sample-entry.errors';
import {
  findCatalogConflict,
  findCodeLockConflict,
  findLineAccountConflict,
  findSaveConflict,
  ISampleEntryConflict,
} from './sample-entry.rules';
import { composeSampleEntryValues, isUsedRow, TSampleEntryRow } from './sample-entry.view';

type TClient = Prisma.TransactionClient;

/** What the entry had before the save: nothing for a new one. */
interface ICurrentEntry {
  code: string | null;
  accountIds: ReadonlySet<string>;
  voucherTypeId: string | null;
  expenseItemId: string | null;
}

const NO_ENTRY: ICurrentEntry = {
  code: null,
  accountIds: new Set(),
  voucherTypeId: null,
  expenseItemId: null,
};

const currentOf = (row: TSampleEntryRow): ICurrentEntry => ({
  code: row.code,
  accountIds: new Set(row.lines.flatMap((line) => [line.debitAccountId, line.creditAccountId])),
  voucherTypeId: row.voucherTypeId,
  expenseItemId: row.expenseItemId,
});

const refuse = (conflict: ISampleEntryConflict | null): void => {
  if (conflict) {
    throw sampleEntryRefusal(conflict);
  }
};

/** The lines as stored: the 4c check let none through without both accounts. */
const composeLines = (input: ISampleEntryInput) =>
  input.lines.map((line) => ({
    lineNo: line.lineNo,
    debitAccountId: line.debitAccountId ?? '',
    creditAccountId: line.creditAccountId ?? '',
    amountMethod: line.amountMethod,
    description: line.description,
  }));

/**
 * "Thêm nghiệp vụ mẫu" and "Sửa" (UC 4.11 bước 2 đến 5). An entry is saved with its lines in one
 * serializable transaction; the unique indexes on the code settle two saves at once (E07).
 */
@Injectable()
export class SampleEntryWritesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLog: AuditLogService,
    private readonly permissions: PermissionsService,
    private readonly reads: SampleEntryReadsService,
    private readonly accounts: AccountLinksService,
    private readonly voucherTypes: VoucherTypeReadsService,
    private readonly expenseItems: ExpenseItemReadsService,
  ) {}

  /** Bước 4: saved Đang dùng, added by a user. */
  async create(input: ISampleEntryInput, context: IAuditContext): Promise<ISampleEntry> {
    const id = await this.saving(input.code, async (tx) => {
      await this.assertSavable(tx, input, null, NO_ENTRY);
      const lines = composeLines(input);
      const created = await tx.sampleEntry.create({
        data: {
          code: input.code,
          name: input.name,
          voucherTypeId: input.voucherTypeId,
          expenseItemId: input.expenseItemId,
          description: input.description,
          keywords: input.keywords,
          isSeeded: false,
          status: ECatalogStatus.Active,
          lines: { create: lines },
        },
        select: { id: true },
      });
      await this.auditLog.record(
        tx,
        context,
        composeSampleEntryEntry(
          EAuditAction.Create,
          created.id,
          null,
          composeSampleEntryValues({ ...input, lines }),
        ),
      );
      return created.id;
    });
    return this.reads.findOne(id);
  }

  /** Bước 5: seeded entries too; the status stays (QT-93 g). */
  async update(
    id: string,
    input: IUpdateSampleEntryInput,
    context: IAuditContext,
  ): Promise<ISampleEntry> {
    await this.saving(input.code, async (tx) => {
      const row = await this.findForEdit(tx, id, context);
      refuse(
        findCodeLockConflict(
          { code: row.code, isSeeded: row.isSeeded, isUsed: isUsedRow(row) },
          input.code,
        ),
      );
      await this.assertSavable(tx, input, id, currentOf(row));
      await this.assertUnchanged(tx, row, input.expectedUpdatedAt, context);
      const lines = composeLines(input);
      await tx.sampleEntryLine.deleteMany({ where: { sampleEntryId: id } });
      await tx.sampleEntry.update({
        where: { id },
        data: {
          code: input.code,
          name: input.name,
          voucherTypeId: input.voucherTypeId,
          expenseItemId: input.expenseItemId,
          description: input.description,
          keywords: input.keywords,
          lines: { create: lines },
        },
      });
      await this.auditLog.record(
        tx,
        context,
        composeSampleEntryEntry(
          EAuditAction.Update,
          id,
          composeSampleEntryValues(row),
          composeSampleEntryValues({ ...input, lines }),
        ),
      );
    });
    return this.reads.findOne(id);
  }

  private async saving<T>(code: string, work: (tx: TClient) => Promise<T>): Promise<T> {
    try {
      return await this.prisma.serializable(work);
    } catch (error) {
      throw toSampleEntryWriteError(error, code);
    }
  }

  /** The diagram's 4d to 4c, then QT-04 and QT-02 b on what the lines and fields point at. */
  private async assertSavable(
    tx: TClient,
    input: ISampleEntryInput,
    selfId: string | null,
    current: ICurrentEntry,
  ): Promise<void> {
    const isCodeTaken =
      (await tx.sampleEntry.count({
        where: {
          code: { equals: input.code, mode: 'insensitive' },
          ...(selfId ? { id: { not: selfId } } : {}),
        },
      })) > 0;
    refuse(
      findSaveConflict({
        code: input.code,
        isCodeNew: input.code.toLowerCase() !== current.code?.toLowerCase(),
        name: input.name,
        lines: input.lines,
        isCodeTaken,
      }),
    );
    await this.assertAccounts(tx, input, current);
    await this.assertCatalogs(tx, input, current);
  }

  private async assertAccounts(
    tx: TClient,
    input: ISampleEntryInput,
    current: ICurrentEntry,
  ): Promise<void> {
    const ids = [
      ...new Set(
        input.lines.flatMap((line) => [line.debitAccountId ?? '', line.creditAccountId ?? '']),
      ),
    ];
    const accounts = await this.accounts.findLinkFacts(tx, ids);
    if (accounts.length !== ids.length) {
      throw new BadRequestException('Unknown account');
    }
    refuse(
      findLineAccountConflict(
        accounts.map((account) => ({
          code: account.code,
          isShared: account.companyId === null,
          isActive: account.isActive,
          isKept: current.accountIds.has(account.id),
        })),
      ),
    );
  }

  private async assertCatalogs(
    tx: TClient,
    { voucherTypeId, expenseItemId }: ISampleEntryInput,
    current: ICurrentEntry,
  ): Promise<void> {
    const voucherType = voucherTypeId
      ? await this.voucherTypes.findLinkFact(tx, voucherTypeId)
      : null;
    const expenseItem = expenseItemId
      ? await this.expenseItems.findLinkFact(tx, expenseItemId)
      : null;
    if ((voucherTypeId && !voucherType) || (expenseItemId && !expenseItem)) {
      throw new BadRequestException('Unknown voucher type or expense item');
    }
    refuse(
      findCatalogConflict([
        ...(voucherType
          ? [
              {
                kind: 'voucherType' as const,
                ...voucherType,
                isKept: voucherTypeId === current.voucherTypeId,
              },
            ]
          : []),
        ...(expenseItem
          ? [
              {
                kind: 'expenseItem' as const,
                ...expenseItem,
                isKept: expenseItemId === current.expenseItemId,
              },
            ]
          : []),
      ]),
    );
  }

  /** MSG-CHUNG-10: an entry deleted since the form read it names who deleted it. */
  private async findForEdit(
    tx: TClient,
    id: string,
    context: IAuditContext,
  ): Promise<TSampleEntryRow> {
    try {
      return await findSampleEntryRow(tx, id);
    } catch (error) {
      if (!(error instanceof NotFoundException)) {
        throw error;
      }
      const line = await this.auditLog.findLastChange(tx, {
        objectType: EAuditObjectType.SampleEntry,
        objectId: id,
        companyId: null,
        actions: [EAuditAction.Delete],
      });
      if (!line) {
        throw error;
      }
      throw sampleEntryRefusal({
        code: EApiErrorCode.SampleEntryRemoved,
        mentions: [
          codeOf(line.before),
          ...(await this.describeActor(tx, line, line.occurredAt, context)),
        ],
      });
    }
  }

  /** FIN-02 mục 2.3 dòng 6: names who saved the entry since the form read it, and when. */
  private async assertUnchanged(
    tx: TClient,
    row: TSampleEntryRow,
    expectedUpdatedAt: string,
    context: IAuditContext,
  ): Promise<void> {
    if (row.updatedAt.getTime() === Date.parse(expectedUpdatedAt)) {
      return;
    }
    const line = await this.auditLog.findLastChange(tx, {
      objectType: EAuditObjectType.SampleEntry,
      objectId: row.id,
      companyId: null,
      actions: [EAuditAction.Update, EAuditAction.Create],
    });
    // MSG-CHUNG-03: the caller's own save, in another tab.
    if (line?.actorId && line.actorId === context.actorId) {
      throw sampleEntryRefusal({
        code: EApiErrorCode.SampleEntryChangedByYou,
        mentions: [row.code, line.occurredAt.toISOString()],
      });
    }
    throw sampleEntryRefusal({
      code: EApiErrorCode.SampleEntryChanged,
      mentions: [row.code, ...(await this.describeActor(tx, line, row.updatedAt, context))],
    });
  }

  private describeActor(
    tx: TClient,
    line: ILastChange | null,
    fallback: Date,
    { companyId }: IAuditContext,
  ): Promise<[string, string, string]> {
    return describeChangeActor(line, fallback, (actorId) =>
      companyId ? this.permissions.findRolesAt(tx, actorId, companyId) : Promise.resolve([]),
    );
  }
}

/** The code a log line kept of the entry it is about. */
const codeOf = (values: Prisma.JsonValue | null): string => {
  const code =
    values !== null && typeof values === 'object' && !Array.isArray(values)
      ? values.code
      : undefined;
  return typeof code === 'string' ? code : '';
};
