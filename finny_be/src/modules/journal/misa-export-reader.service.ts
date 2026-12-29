import { IMisaExportInput } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { vietnamDayStart } from '../../common/jobs/daily-time';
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
  EXPORTED_ENTRY_SELECT,
  TExportedEntryRow,
  TMisaReadState,
  toEarlierRow,
  toPeriodEntry,
  toReadState,
} from './misa-export.view';
import { createMisaRulePicker, IMisaMappingRule } from './misa-mapping.rules';
import { MisaRuleCatalogService } from './misa-rule-catalog.service';
import { isInMisaVersion, readMisaMarks } from './misa-version.rules';
import { findMisaPeriodIds, findMisaPeriodPartnerIds } from './misa-version.sql';
import { inOrderOf, uniqueIds } from './unique-ids';

type TTx = Prisma.TransactionClient;

/** Everything an export of a period is made from, all of one moment. */
export interface IMisaExportReading {
  companyCode: string;
  period: { id: string; startDate: string; endDate: string };
  /** The number of the last export made before this reading. */
  lastExportNo: number;
  plan: IMisaExportPlan;
  /** The second sheet; `null` when the period was never exported. */
  comparison: IMisaComparedEntry[] | null;
  /** Every entry of the file: it is only good as long as none of them changes. */
  states: TMisaReadState[];
  /** The entries read that wear "Cần xuất lại". */
  flaggedIds: ReadonlySet<string>;
  /** The mapping as read, every rule the company sees. */
  rules: IMisaMappingRule[];
}

const PERIOD_SELECT = {
  id: true,
  startDate: true,
  endDate: true,
  company: { select: { code: true, ledgerState: { select: { lastMisaExportNo: true } } } },
} satisfies Prisma.AccountingPeriodSelect;

type TPeriodRow = Prisma.AccountingPeriodGetPayload<{ select: typeof PERIOD_SELECT }>;

interface IPeriodAsk {
  companyId: string;
  period: Pick<TPeriodRow, 'id' | 'startDate' | 'endDate'>;
}

interface IPeriodBooks {
  /** Closed in the MISA version of the period, in the order of the books. */
  entries: IMisaPeriodEntry[];
  gone: IMisaEntryState[];
  earlier: IMisaEarlierRow[];
  states: TMisaReadState[];
  flaggedIds: ReadonlySet<string>;
}

/**
 * Of the entries an earlier export of the period held and that are not closed there now: out of the
 * MISA version, or closed in another period. One "Chưa chốt" is not told about until it is closed.
 */
const hasLeftPeriod = (row: TExportedEntryRow): boolean =>
  !isInMisaVersion(row, row.misaVersion) || readMisaMarks(row, row.misaVersion).isClosed;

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

  /**
   * QT-89, "Đối tác mới": whether an entry of the period names a partner added to Finny since the
   * period began, which MISA has to get before the file. Closed or not, every entry of the MISA
   * version counts; a merged partner counts as the one kept, whose code the file gives.
   */
  hasNewPartners(companyId: string, periodId: string): Promise<boolean> {
    return readLedgerSnapshot(this.prisma, async (tx) => {
      const { startDate, endDate } = await this.readPeriod(tx, companyId, periodId);
      const ids = await findMisaPeriodPartnerIds(tx, { companyId, startDate, endDate });
      const addedSince = { createdAt: { gte: vietnamDayStart(fromDateColumn(startDate)) } };
      const found = await tx.partner.findFirst({
        where: {
          id: { in: ids },
          OR: [{ mergedIntoId: null, ...addedSince }, { mergedInto: addedSince }],
        },
        select: { id: true },
      });
      return found !== null;
    });
  }

  private async readInside(
    tx: TTx,
    companyId: string,
    { periodId, onlyNew }: IMisaExportInput,
  ): Promise<IMisaExportReading> {
    const period = await this.readPeriod(tx, companyId, periodId);
    const { entries, gone, earlier, ...books } = await this.readBooks(tx, { companyId, period });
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
      ...books,
      rules,
    };
  }

  private async readPeriod(tx: TTx, companyId: string, periodId: string): Promise<TPeriodRow> {
    const period = await tx.accountingPeriod.findFirst({
      where: { id: periodId, companyId },
      select: PERIOD_SELECT,
    });
    if (period === null) {
      throw journalEntryErrors.rejected('periodId: no such period at the working company');
    }
    return period;
  }

  /**
   * QT-89: the entries closed in the MISA version of the period, and those its earlier exports
   * held, with every export they are in.
   */
  private async readBooks(tx: TTx, { companyId, period }: IPeriodAsk): Promise<IPeriodBooks> {
    const { startDate, endDate } = period;
    const closedIds = await findMisaPeriodIds(tx, {
      companyId,
      startDate,
      endDate,
      isClosed: true,
    });
    const earlier = await tx.misaExportEntry.findMany({
      where: {
        misaExport: { companyId },
        OR: [{ misaExport: { periodId: period.id } }, { journalEntryId: { in: closedIds } }],
      },
      select: EARLIER_ROW_SELECT,
    });
    const exportedIds = earlier.map(({ journalEntryId }) => journalEntryId);
    const rows = await tx.journalEntry.findMany({
      where: { companyId, id: { in: uniqueIds([...closedIds, ...exportedIds]) } },
      select: EXPORTED_ENTRY_SELECT,
    });
    const isClosedHere = new Set(closedIds);
    const current = inOrderOf(closedIds, rows);
    const gone = rows.filter((row) => !isClosedHere.has(row.id) && hasLeftPeriod(row));
    const told = [...current, ...gone];
    return {
      entries: current.map(toPeriodEntry),
      gone: gone.map(toPeriodEntry),
      earlier: earlier.map(toEarlierRow),
      states: told.map(toReadState),
      flaggedIds: new Set(
        told.filter(({ needsMisaReexport }) => needsMisaReexport).map(({ id }) => id),
      ),
    };
  }
}
