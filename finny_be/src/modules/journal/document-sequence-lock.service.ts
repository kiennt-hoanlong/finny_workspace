import { EAuditAction, EAuditModule, EAuditObjectType } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { fromDateColumn } from '../../database/date-column';
import { IAuditEntry } from '../audit-log/audit-log.service';
import {
  composeCycle,
  composeOpeningLastIssued,
  formatSequenceNumber,
  INumberingCycle,
  INumberingRule,
} from './journal-numbering.rules';
import { LedgerCatalogService } from './ledger-catalog.service';

type TTx = Prisma.TransactionClient;

export interface IPeriodSequencesAsk {
  companyId: string;
  /** The period FIN-02 locks or opens again. */
  periodId: string;
}

/** A sequence of document numbers a period closed or opened again. */
export interface IPeriodSequence {
  documentTypeId: string;
  documentTypeName: string;
  /** `2027` or `2027-03`. */
  cycleKey: string;
  /** The last number it gave, as printed; `null` when it gave none. */
  lastNumber: string | null;
}

export interface IPeriodSequences {
  sequences: IPeriodSequence[];
  /** For the caller to write at the end of its transaction. Only of the sequences that gave a number. */
  auditEntries: IAuditEntry[];
}

/** A sequence whose cycle ends with the period. */
interface IEndingCycle {
  documentTypeId: string;
  documentTypeName: string;
  rule: INumberingRule;
  cycle: INumberingCycle;
}

interface ISequenceRow {
  id: string;
  documentTypeId: string;
  cycleKey: string;
  lastIssued: number;
  firstIssuedAt: Date | null;
}

const SEQUENCE_ROW_SELECT = {
  id: true,
  documentTypeId: true,
  cycleKey: true,
  lastIssued: true,
  firstIssuedAt: true,
} satisfies Prisma.DocumentNumberSequenceSelect;

/**
 * FIN-02 QT-74 d and e, QT-10 g: the sequences of document numbers close with the last period of
 * their cycle and open again with it (fin02-needs C6). Called in the transaction that locks the
 * period or opens it again, once the row of the period is held; it writes no audit line itself.
 */
@Injectable()
export class DocumentSequenceLockService {
  constructor(private readonly catalog: LedgerCatalogService) {}

  /**
   * Every sequence whose cycle ends with the period: the monthly ones of its month, and the yearly
   * ones when it is the last of its fiscal year. A type that gave no number in the cycle gets a
   * closed row too: a document of 31/12 posted in January would open the sequence again otherwise.
   */
  async close(tx: TTx, ask: IPeriodSequencesAsk, at: Date): Promise<IPeriodSequences> {
    const { companyId, periodId } = ask;
    const { month, cycles } = await this.readEndingCycles(tx, ask, { lock: true });
    const closed = await tx.$queryRaw<ISequenceRow[]>`
      INSERT INTO "document_number_sequences" AS "sequence"
        ("id", "companyId", "documentTypeId", "cycleKey", "lastIssued", "closedAt",
          "closedByPeriodId")
      SELECT gen_random_uuid()::text, ${companyId}, "typeId", "key", "last", ${at}, ${periodId}
      FROM unnest(
        ${cycles.map(({ documentTypeId }) => documentTypeId)}::text[],
        ${cycles.map(({ cycle }) => cycle.key)}::text[],
        ${cycles.map(({ rule, cycle }) => composeOpeningLastIssued(rule, cycle))}::integer[]
      ) AS "ending"("typeId", "key", "last")
      ON CONFLICT ("companyId", "documentTypeId", "cycleKey") DO UPDATE
        SET "closedAt" = EXCLUDED."closedAt", "closedByPeriodId" = EXCLUDED."closedByPeriodId"
        WHERE "sequence"."closedAt" IS NULL
      RETURNING "id", "documentTypeId", "cycleKey", "lastIssued", "firstIssuedAt"`;
    return this.describe(ask, 'CLOSE', month, cycles, closed);
  }

  /**
   * Those this period closed. One that never gave a number goes: the next one to need it opens it
   * by the rule of that day, which may have changed.
   */
  async reopen(tx: TTx, ask: IPeriodSequencesAsk): Promise<IPeriodSequences> {
    const closedByPeriod = { companyId: ask.companyId, closedByPeriodId: ask.periodId };
    const { month, cycles } = await this.readEndingCycles(tx, ask, { lock: false });
    await tx.documentNumberSequence.deleteMany({
      where: { ...closedByPeriod, firstIssuedAt: null },
    });
    const reopened = await tx.documentNumberSequence.updateManyAndReturn({
      where: closedByPeriod,
      data: { closedAt: null, closedByPeriodId: null },
      select: SEQUENCE_ROW_SELECT,
    });
    return this.describe(ask, 'REOPEN', month, cycles, reopened);
  }

  /** By the rule in force on the last day of the period: a cycle has one rule only (QT-73 c). */
  private async readEndingCycles(
    tx: TTx,
    { companyId, periodId }: IPeriodSequencesAsk,
    { lock }: { lock: boolean },
  ): Promise<{ month: string; cycles: IEndingCycle[] }> {
    const period = await tx.accountingPeriod.findFirstOrThrow({
      where: { id: periodId, companyId },
      select: { startDate: true, endDate: true },
    });
    const lastDay = fromDateColumn(period.endDate);
    // In id order, as the rows of two locks are taken.
    const types = await tx.voucherType.findMany({
      orderBy: { id: 'asc' },
      select: { id: true, name: true },
    });
    const lookups = await this.catalog.resolveNumberingRules(
      tx,
      companyId,
      types.map(({ id }) => ({ voucherTypeId: id, date: lastDay })),
      { lock },
    );
    const cycles = types.flatMap(({ id, name }, index): IEndingCycle[] => {
      const lookup = lookups[index];
      // No rule yet: documents caught up keep the number they came with (QT-73 h).
      if (lookup === undefined || lookup.rule === null) {
        return [];
      }
      const { rule, fiscalYear } = lookup;
      const cycle = composeCycle(rule.resetCycle, lastDay, fiscalYear);
      return cycle.lastDay === lastDay
        ? [{ documentTypeId: id, documentTypeName: name, rule, cycle }]
        : [];
    });
    return { month: fromDateColumn(period.startDate).slice(0, 7), cycles };
  }

  private describe(
    { companyId }: IPeriodSequencesAsk,
    event: 'CLOSE' | 'REOPEN',
    month: string,
    cycles: readonly IEndingCycle[],
    rows: readonly ISequenceRow[],
  ): IPeriodSequences {
    const described = cycles.flatMap(({ documentTypeId, documentTypeName, rule, cycle }) => {
      const row = rows.find(
        (candidate) =>
          candidate.documentTypeId === documentTypeId && candidate.cycleKey === cycle.key,
      );
      if (row === undefined) {
        return [];
      }
      const lastNumber =
        row.firstIssuedAt === null ? null : formatSequenceNumber(rule, cycle, row.lastIssued);
      return [
        {
          id: row.id,
          sequence: { documentTypeId, documentTypeName, cycleKey: cycle.key, lastNumber },
        },
      ];
    });
    return {
      sequences: described.map(({ sequence }) => sequence),
      auditEntries: described
        .filter(({ sequence }) => sequence.lastNumber !== null)
        .map(({ id, sequence }) => ({
          action: EAuditAction.Update,
          objectType: EAuditObjectType.DocumentNumberSequence,
          module: EAuditModule.Fin13,
          objectId: id,
          companyId,
          after: { event, period: month, ...sequence },
        })),
    };
  }
}
