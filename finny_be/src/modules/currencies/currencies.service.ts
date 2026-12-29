import {
  EApiErrorCode,
  EApprovalRequestKind,
  EApprovalRequestStatus,
  EApprovalTargetType,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  ECatalogStatus,
  ICreateCurrencyInput,
  ICurrency,
  IUpdateCurrencyInput,
} from '@finny/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { diffFields } from '../../common/rules/diff-fields';
import { isForeignKeyViolation, isUniqueViolation } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import { IVersionedRecord, RecordVersionsService } from '../access-control/record-versions.service';
import { AuditLogService, IAuditEntry } from '../audit-log/audit-log.service';
import { currencyConflictError } from './currency-errors';
import {
  findCreateConflict,
  findDeactivateConflict,
  findDeleteConflict,
  findUpdateConflict,
} from './currency.rules';

/**
 * A currency any row points to (QT-02 a), FIN-13's draft entries included. Each `some` is an
 * EXISTS: it stops at the first row of a currency in use. For one used nowhere it reads the whole
 * table, as `journal_entries` has no index by currency; so the entries, the largest, come last.
 */
const IS_USED = {
  OR: [
    { cashSources: { some: {} } },
    { misaMappingRules: { some: {} } },
    { accountBalances: { some: {} } },
    { accountPartyBalances: { some: {} } },
    { misaVersionEntries: { some: {} } },
    { journalEntries: { some: {} } },
  ],
} satisfies Prisma.CurrencyWhereInput;

const CURRENCY_SELECT = {
  code: true,
  name: true,
  decimals: true,
  isBase: true,
  status: true,
  updatedAt: true,
} satisfies Prisma.CurrencySelect;

type TCurrencyRow = Prisma.CurrencyGetPayload<{ select: typeof CURRENCY_SELECT }>;

const toView = (row: TCurrencyRow, isUsed: boolean): ICurrency => ({
  ...row,
  isUsed,
  updatedAt: row.updatedAt.toISOString(),
});

/** As the log names it: by its code, for the whole group. */
const versionOf = ({ code, updatedAt }: TCurrencyRow): IVersionedRecord => ({
  objectType: EAuditObjectType.Currency,
  objectId: code,
  names: [code],
  updatedAt,
});

const notFound = (): NotFoundException => new NotFoundException('Currency not found');

/** Currencies are shared by the group: a line of the log belongs to no company. */
const composeEntry = (
  action: EAuditAction,
  code: string,
  before: object | null,
  after: object | null,
): IAuditEntry => ({
  action,
  module: EAuditModule.Fin02,
  objectType: EAuditObjectType.Currency,
  objectId: code,
  companyId: null,
  before: before && { ...before },
  after: after && { ...after },
});

/**
 * "Loại tiền" (FIN-02 UC 4.13, the currency part). A currency is "used" once any row points to it:
 * its decimals are locked (2k) and it is never deleted (2d, QT-02).
 */
@Injectable()
export class CurrenciesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLog: AuditLogService,
    private readonly versions: RecordVersionsService,
  ) {}

  async findAll(): Promise<ICurrency[]> {
    const rows = await this.prisma.currency.findMany({
      select: CURRENCY_SELECT,
      orderBy: { code: 'asc' },
    });
    const used = await this.findUsedCodes(this.prisma);
    return rows.map((row) => toView(row, used.has(row.code)));
  }

  async findOne(code: string): Promise<ICurrency> {
    const row = await this.findRow(this.prisma, code);
    if (!row) {
      throw notFound();
    }
    return toView(row, await this.isUsed(this.prisma, code));
  }

  /** 2a is the primary key: two people adding the same code get one row and one 2a (E05). */
  async create(input: ICreateCurrencyInput, context: IAuditContext): Promise<ICurrency> {
    const refusal = findCreateConflict(input);
    if (refusal) {
      throw currencyConflictError(refusal);
    }
    try {
      await this.prisma.serializable(async (tx) => {
        await tx.currency.create({ data: { ...input, status: ECatalogStatus.Active } });
        await this.auditLog.record(
          tx,
          context,
          composeEntry(EAuditAction.Create, input.code, null, { ...input }),
        );
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw currencyConflictError({
          code: EApiErrorCode.CurrencyCodeTaken,
          mentions: [input.code],
        });
      }
      throw error;
    }
    return this.findOne(input.code);
  }

  /** Bước 3. An edit that changes nothing writes nothing, but not over a newer version. */
  async update(
    code: string,
    { code: sentCode, expectedUpdatedAt, ...input }: IUpdateCurrencyInput & { code?: string },
    context: IAuditContext,
  ): Promise<ICurrency> {
    await this.prisma.serializable(async (tx) => {
      const row = await this.findForWrite(tx, code, context);
      const { before, after } = diffFields(row, input);
      const isUnchanged = Object.keys(after).length === 0;
      await this.versions.assertFresh(
        tx,
        versionOf(row),
        expectedUpdatedAt,
        context,
        isUnchanged && (sentCode === undefined || sentCode === code),
      );
      const refusal = findUpdateConflict(row, await this.isUsed(tx, code), {
        ...input,
        code: sentCode,
      });
      if (refusal) {
        throw currencyConflictError(refusal);
      }
      // Sent again, or saved as it was read.
      if (isUnchanged) {
        return;
      }
      await tx.currency.update({ where: { code }, data: input });
      await this.auditLog.record(
        tx,
        context,
        composeEntry(EAuditAction.Update, code, before, after),
      );
    });
    return this.findOne(code);
  }

  /** 2c, 2g and issue #19, checked in the transaction that changes the status. */
  async deactivate(
    code: string,
    expectedUpdatedAt: string,
    context: IAuditContext,
  ): Promise<ICurrency> {
    const { Active, Inactive } = ECatalogStatus;
    return this.moveStatus(code, [Active, Inactive], expectedUpdatedAt, context, async (tx) => {
      const refusal = findDeactivateConflict({ code }, await this.findSources(tx, code));
      if (refusal) {
        throw currencyConflictError(refusal);
      }
    });
  }

  async reactivate(
    code: string,
    expectedUpdatedAt: string,
    context: IAuditContext,
  ): Promise<ICurrency> {
    const { Active, Inactive } = ECatalogStatus;
    return this.moveStatus(code, [Inactive, Active], expectedUpdatedAt, context);
  }

  /** 2d: any row pointing to it (the foreign keys) means it is used. */
  async remove(code: string, expectedUpdatedAt: string, context: IAuditContext): Promise<void> {
    try {
      await this.prisma.serializable(async (tx) => {
        const row = await this.findRow(tx, code);
        if (!row) {
          if (await this.settleMissing(tx, code, context, true)) {
            return;
          }
          throw notFound();
        }
        await this.versions.assertFresh(tx, versionOf(row), expectedUpdatedAt, context, false);
        const refusal = findDeleteConflict(row, await this.isUsed(tx, code));
        if (refusal) {
          throw currencyConflictError(refusal);
        }
        await tx.currency.delete({ where: { code } });
        await this.auditLog.record(
          tx,
          context,
          composeEntry(EAuditAction.Delete, code, { name: row.name }, null),
        );
      });
    } catch (error) {
      if (isForeignKeyViolation(error, '_fkey')) {
        throw currencyConflictError({ code: EApiErrorCode.CurrencyInUse, mentions: [] });
      }
      throw error;
    }
  }

  private findRow(client: Prisma.TransactionClient, code: string): Promise<TCurrencyRow | null> {
    return client.currency.findUnique({ where: { code }, select: CURRENCY_SELECT });
  }

  /** The currency an edit or a status is about; one deleted names who deleted it. */
  private async findForWrite(
    tx: Prisma.TransactionClient,
    code: string,
    context: IAuditContext,
  ): Promise<TCurrencyRow> {
    const row = await this.findRow(tx, code);
    if (!row) {
      await this.settleMissing(tx, code, context, false);
      throw notFound();
    }
    return row;
  }

  private settleMissing(
    tx: Prisma.TransactionClient,
    code: string,
    context: IAuditContext,
    isDelete: boolean,
  ): Promise<'repeat' | null> {
    return this.versions.settleMissing(
      tx,
      { objectType: EAuditObjectType.Currency, objectId: code },
      context,
      { isDelete, namesOf: () => [code] },
    );
  }

  private async isUsed(client: Prisma.TransactionClient, code: string): Promise<boolean> {
    return (await this.findUsedCodes(client, code)).has(code);
  }

  /** The currencies in use, or only `code` if it is. */
  private async findUsedCodes(
    client: Prisma.TransactionClient,
    code?: string,
  ): Promise<ReadonlySet<string>> {
    const used = await client.currency.findMany({
      where: { ...IS_USED, code },
      select: { code: true },
    });
    return new Set(used.map((currency) => currency.code));
  }

  /** The cash sources of the currency, and which inactive ones wait to be used again. */
  private async findSources(tx: Prisma.TransactionClient, code: string) {
    const sources = await tx.cashSource.findMany({
      where: { currencyCode: code },
      select: { id: true, code: true, status: true },
      orderBy: { code: 'asc' },
    });
    const waiting = await tx.approvalRequest.findMany({
      where: {
        kind: EApprovalRequestKind.CashSourceReactivate,
        targetType: EApprovalTargetType.CashSource,
        targetKey: { in: sources.map((source) => source.id) },
        status: EApprovalRequestStatus.Pending,
      },
      select: { targetKey: true },
    });
    const reactivating = new Set(waiting.map((request) => request.targetKey));
    return sources.map((source) => ({
      code: source.code,
      status: source.status,
      hasPendingReactivation: reactivating.has(source.id),
    }));
  }

  /**
   * FIN-01 mục 6 dòng 12: a status the currency already has is refused, or a success for whoever
   * gave it; nothing is logged. `check`: what else keeps it from moving.
   */
  private async moveStatus(
    code: string,
    [from, to]: [ECatalogStatus, ECatalogStatus],
    expectedUpdatedAt: string,
    context: IAuditContext,
    check: (tx: Prisma.TransactionClient) => Promise<void> = () => Promise.resolve(),
  ): Promise<ICurrency> {
    await this.prisma.serializable(async (tx) => {
      const row = await this.findForWrite(tx, code, context);
      const verdict = await this.versions.assertMove(
        tx,
        versionOf(row),
        expectedUpdatedAt,
        context,
        {
          current: row.status,
          from,
          to,
          alreadyDone: () =>
            currencyConflictError({ code: EApiErrorCode.CurrencyStatusChanged, mentions: [] }),
        },
      );
      if (verdict === 'repeat') {
        return;
      }
      await check(tx);
      await tx.currency.update({ where: { code }, data: { status: to } });
      await this.auditLog.record(
        tx,
        context,
        composeEntry(EAuditAction.Update, code, { status: from }, { status: to }),
      );
    });
    return this.findOne(code);
  }
}
