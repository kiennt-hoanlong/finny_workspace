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
import { isForeignKeyViolation, isUniqueViolation } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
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
} satisfies Prisma.CurrencySelect;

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
  ) {}

  async findAll(): Promise<ICurrency[]> {
    const rows = await this.prisma.currency.findMany({
      select: CURRENCY_SELECT,
      orderBy: { code: 'asc' },
    });
    const used = await this.findUsedCodes(this.prisma);
    return rows.map((row) => ({ ...row, isUsed: used.has(row.code) }));
  }

  async findOne(code: string): Promise<ICurrency> {
    return this.findCurrency(this.prisma, code);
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

  async update(
    code: string,
    { code: sentCode, ...input }: IUpdateCurrencyInput & { code?: string },
    context: IAuditContext,
  ): Promise<ICurrency> {
    await this.prisma.serializable(async (tx) => {
      const current = await this.findCurrency(tx, code);
      const refusal = findUpdateConflict(current, current.isUsed, { ...input, code: sentCode });
      if (refusal) {
        throw currencyConflictError(refusal);
      }
      const before = { name: current.name, decimals: current.decimals, isBase: current.isBase };
      const changed = Object.keys(input).filter(
        (key) => before[key as keyof typeof before] !== input[key as keyof IUpdateCurrencyInput],
      );
      if (changed.length === 0) {
        return;
      }
      await tx.currency.update({ where: { code }, data: input });
      await this.auditLog.record(
        tx,
        context,
        composeEntry(
          EAuditAction.Update,
          code,
          Object.fromEntries(changed.map((key) => [key, before[key as keyof typeof before]])),
          Object.fromEntries(changed.map((key) => [key, input[key as keyof IUpdateCurrencyInput]])),
        ),
      );
    });
    return this.findOne(code);
  }

  /** 2c, 2g and issue #19, checked in the transaction that changes the status. */
  async deactivate(code: string, context: IAuditContext): Promise<ICurrency> {
    await this.prisma.serializable(async (tx) => {
      const currency = await this.findRow(tx, code);
      const refusal = findDeactivateConflict(currency, await this.findSources(tx, code));
      if (refusal) {
        throw currencyConflictError(refusal);
      }
      await this.moveStatus(tx, code, ECatalogStatus.Active, ECatalogStatus.Inactive, context);
    });
    return this.findOne(code);
  }

  async reactivate(code: string, context: IAuditContext): Promise<ICurrency> {
    await this.prisma.serializable(async (tx) => {
      await this.findRow(tx, code);
      await this.moveStatus(tx, code, ECatalogStatus.Inactive, ECatalogStatus.Active, context);
    });
    return this.findOne(code);
  }

  /** 2d: any row pointing to it (the foreign keys) means it is used. */
  async remove(code: string, context: IAuditContext): Promise<void> {
    try {
      await this.prisma.serializable(async (tx) => {
        const currency = await this.findCurrency(tx, code);
        const refusal = findDeleteConflict(currency, currency.isUsed);
        if (refusal) {
          throw currencyConflictError(refusal);
        }
        await tx.currency.delete({ where: { code } });
        await this.auditLog.record(
          tx,
          context,
          composeEntry(EAuditAction.Delete, code, { name: currency.name }, null),
        );
      });
    } catch (error) {
      if (isForeignKeyViolation(error, '_fkey')) {
        throw currencyConflictError({ code: EApiErrorCode.CurrencyInUse, mentions: [] });
      }
      throw error;
    }
  }

  private async findCurrency(client: Prisma.TransactionClient, code: string): Promise<ICurrency> {
    const row = await this.findRow(client, code);
    return { ...row, isUsed: (await this.findUsedCodes(client, code)).has(code) };
  }

  private async findRow(
    client: Prisma.TransactionClient,
    code: string,
  ): Promise<Omit<ICurrency, 'isUsed'>> {
    const row = await client.currency.findUnique({ where: { code }, select: CURRENCY_SELECT });
    if (!row) {
      throw new NotFoundException('Currency not found');
    }
    return row;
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

  /** FIN-01 mục 6 dòng 12: a currency not in `from` is refused and nothing is logged. */
  private async moveStatus(
    tx: Prisma.TransactionClient,
    code: string,
    from: ECatalogStatus,
    to: ECatalogStatus,
    context: IAuditContext,
  ): Promise<void> {
    const { count } = await tx.currency.updateMany({
      where: { code, status: from },
      data: { status: to },
    });
    if (count === 0) {
      throw currencyConflictError({ code: EApiErrorCode.CurrencyStatusChanged, mentions: [] });
    }
    await this.auditLog.record(
      tx,
      context,
      composeEntry(EAuditAction.Update, code, { status: from }, { status: to }),
    );
  }
}
