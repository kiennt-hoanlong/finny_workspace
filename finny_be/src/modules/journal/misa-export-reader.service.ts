import { IMisaExportInput, ON_BOOK_ENTRY_STATUSES } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { fromDateColumn } from '../../database/date-column';
import { PrismaService } from '../../database/prisma.service';
import { journalEntryErrors } from './journal-entry.errors';
import { LedgerScopeService } from './ledger-scope.service';
import { readLedgerSnapshot } from './ledger-snapshot';
import { compareWithEarlier, IMisaComparedEntry } from './misa-export-comparison.rules';
import {
  composeFirstExportNos,
  IMisaEarlierRow,
  IMisaEntryState,
  IMisaExportPlan,
  IMisaPeriodEntry,
  planMisaExport,
} from './misa-export.rules';
import {
  EARLIER_ROW_SELECT,
  ENTRY_STATE_SELECT,
  PERIOD_ENTRY_SELECT,
  toEarlierRow,
  toEntryState,
  toPeriodEntry,
} from './misa-export.view';
import { createMisaRulePicker, IMisaMappingRule } from './misa-mapping.rules';
import { MisaRuleCatalogService } from './misa-rule-catalog.service';

type TTx = Prisma.TransactionClient;

/** Everything an export of a period is made from, all of one moment. */
export interface IMisaExportReading {
  companyCode: string;
  period: { id: string; startDate: string; endDate: string };
  /** The number of the last export made before this reading. */
  lastExportNo: number;
  plan: IMisaExportPlan;
  /** The third sheet; `null` when the period was never exported. */
  comparison: IMisaComparedEntry[] | null;
  /** Every entry read: the file is only good as long as none of them changes. */
  states: IMisaEntryState[];
  /** The entries read that wear "Cần xuất lại". */
  flaggedIds: ReadonlySet<string>;
  /** The mapping as read, every rule the company sees. */
  rules: IMisaMappingRule[];
}

interface IPeriodBooks {
  entries: IMisaPeriodEntry[];
  gone: IMisaEntryState[];
  earlier: IMisaEarlierRow[];
  flaggedIds: ReadonlySet<string>;
}

const idsOf = (rows: readonly { id: string }[]): string[] => rows.map(({ id }) => id);

/** What the check (4.9) and the export (4.10) read, in one snapshot of the books (D-18). */
@Injectable()
export class MisaExportReaderService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scope: LedgerScopeService,
    private readonly mapping: MisaRuleCatalogService,
  ) {}

  read(companyId: string, input: IMisaExportInput): Promise<IMisaExportReading> {
    return readLedgerSnapshot(this.prisma, (tx) => this.readInside(tx, companyId, input));
  }

  private async readInside(
    tx: TTx,
    companyId: string,
    { periodId, onlyNew }: IMisaExportInput,
  ): Promise<IMisaExportReading> {
    const period = await tx.accountingPeriod.findFirst({
      where: { id: periodId, companyId },
      select: {
        id: true,
        startDate: true,
        endDate: true,
        company: { select: { code: true, ledgerState: { select: { lastMisaExportNo: true } } } },
      },
    });
    if (period === null) {
      throw journalEntryErrors.rejected('periodId: no such period at the working company');
    }
    const { entries, gone, earlier, flaggedIds } = await this.readBooks(tx, companyId, periodId);
    const rules = await this.mapping.readRules(tx, companyId);
    const chart = await this.scope.readChart(tx, companyId);
    return {
      companyCode: period.company.code,
      period: {
        id: period.id,
        startDate: fromDateColumn(period.startDate),
        endDate: fromDateColumn(period.endDate),
      },
      lastExportNo: period.company.ledgerState?.lastMisaExportNo ?? 0,
      plan: planMisaExport({
        entries,
        onlyNew,
        firstExportNos: composeFirstExportNos(earlier),
        pickRule: createMisaRulePicker(
          rules,
          new Map(chart.map(({ id, parentId }) => [id, parentId])),
        ),
      }),
      comparison: compareWithEarlier({ periodId, current: entries, gone, earlier }),
      states: [...entries, ...gone],
      flaggedIds,
      rules,
    };
  }

  /** The entries of the period and those its earlier exports held, with every export they are in. */
  private async readBooks(tx: TTx, companyId: string, periodId: string): Promise<IPeriodBooks> {
    const inBooks = {
      companyId,
      periodId,
      status: { in: [...ON_BOOK_ENTRY_STATUSES] },
    } satisfies Prisma.JournalEntryWhereInput;
    const current = await tx.journalEntry.findMany({
      where: inBooks,
      orderBy: [{ postingDate: 'asc' }, { entryNumberSeq: 'asc' }, { id: 'asc' }],
      select: PERIOD_ENTRY_SELECT,
    });
    const earlier = await tx.misaExportEntry.findMany({
      where: {
        misaExport: { companyId },
        OR: [{ misaExport: { periodId } }, { journalEntry: inBooks }],
      },
      select: EARLIER_ROW_SELECT,
    });
    const currentIds = new Set(idsOf(current));
    const goneIds = new Set(
      earlier.map(({ journalEntryId }) => journalEntryId).filter((id) => !currentIds.has(id)),
    );
    const gone = await tx.journalEntry.findMany({
      where: { companyId, id: { in: [...goneIds] } },
      select: ENTRY_STATE_SELECT,
    });
    return {
      entries: current.map(toPeriodEntry),
      gone: gone.map(toEntryState),
      earlier: earlier.map(toEarlierRow),
      flaggedIds: new Set(
        idsOf([...current, ...gone].filter(({ needsMisaReexport }) => needsMisaReexport)),
      ),
    };
  }
}
