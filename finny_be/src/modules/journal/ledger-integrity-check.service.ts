import { EAuditSource, ELedgerCheckType } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { JournalEntryStatus, LockStatus, Prisma } from '@prisma/client';
import { composeSystemAuditContext } from '../../common/decorators/audit-context.decorator';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { PrismaService } from '../../database/prisma.service';
import { CHECKSUM_VERSION, computeEntryChecksum } from './journal-entry-checksum.rules';
import { SAVED_ENTRY_SELECT } from './journal-entry-saved';
import { JournalNumberingService } from './journal-numbering.service';
import { LedgerCheckNoticesService } from './ledger-check-notices.service';
import { ILedgerRun, LedgerCheckRunsService, TClock } from './ledger-check-runs.service';
import { LedgerIncidentsService } from './ledger-incidents.service';
import { placeNumberGaps } from './ledger-integrity.rules';
import { retryWhileBusy } from './ledger-retry';
import { readLedgerSnapshot } from './ledger-snapshot';
import { LEDGER_BATCH_TIMEOUT_MS, LedgerWriteService } from './ledger-write.service';
import { readPeriodChecksum } from './period-checksum';

type TTx = Prisma.TransactionClient;

/** Entries read at a time, each with its lines. */
const BATCH_SIZE = 500;

/** Only an entry in the books has a checksum to keep; a cancelled one keeps its number alone. */
const CHECKED_STATUSES = [JournalEntryStatus.POSTED, JournalEntryStatus.REVERSED];

const CHECKED_ENTRY_SELECT = {
  ...SAVED_ENTRY_SELECT,
  checksum: true,
  checksumVersion: true,
} satisfies Prisma.JournalEntrySelect;

type TCheckedEntry = Prisma.JournalEntryGetPayload<{ select: typeof CHECKED_ENTRY_SELECT }>;

/** What does not fit, before it has a row. */
interface ILedgerFinding {
  checkType: ELedgerCheckType;
  journalEntryId: string | null;
  /** The number of the entry, or the one missing, for the notice; not kept. */
  entryNumber: string | null;
  periodId: string | null;
  fiscalYearId: string | null;
  missingSeq: number | null;
  storedValue: string | null;
  computedValue: string | null;
}

/** "Kiểm tra sổ" of one period, which a person waits for. */
export interface IPeriodCheckScope {
  periodId: string;
  actorId: string;
  audit: IAuditContext;
  /** How long it waits for the books before it fails. */
  patienceMs: number;
}

interface ILedgerLook {
  entriesChecked: number;
  periodsChecked: number;
  findings: ILedgerFinding[];
}

const chunk = <TItem>(items: readonly TItem[], size: number): TItem[][] =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, index) =>
    items.slice(index * size, (index + 1) * size),
  );

/** An entry whose content no longer gives the checksum it was posted with. */
const checkEntry = (entry: TCheckedEntry): ILedgerFinding[] => {
  const computed = computeEntryChecksum(entry, entry.lines);
  if (entry.checksum === computed && entry.checksumVersion === CHECKSUM_VERSION) {
    return [];
  }
  return [
    {
      checkType: ELedgerCheckType.EntryChecksum,
      journalEntryId: entry.id,
      entryNumber: entry.entryNumber,
      periodId: entry.periodId,
      fiscalYearId: entry.fiscalYearId,
      missingSeq: null,
      storedValue: entry.checksum,
      computedValue: computed,
    },
  ];
};

/**
 * QT-31 f: whether the books are still what Finny wrote. Three checks: the checksum of every entry,
 * the one of every locked period, and the entry numbers without a gap. A run already made is taken
 * to its end; the caller marks it failed when this throws.
 */
@Injectable()
export class LedgerIntegrityCheckService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerWriteService,
    private readonly numbering: JournalNumberingService,
    private readonly runs: LedgerCheckRunsService,
    private readonly incidents: LedgerIncidentsService,
    private readonly notices: LedgerCheckNoticesService,
  ) {}

  /**
   * Looks at everything in one snapshot, then again, with the books held, at what did not fit: an
   * entry amended or a number given in between is no tampering. With a `scope`, only at the entries
   * and the checksum of one period. Answers how many findings stand.
   */
  async check(run: ILedgerRun, clock: TClock, scope?: IPeriodCheckScope): Promise<number> {
    const { companyId } = run;
    const audit = scope?.audit ?? composeSystemAuditContext(EAuditSource.Schedule);
    const look = await readLedgerSnapshot(this.prisma, (tx) =>
      this.lookAt(tx, companyId, scope?.periodId),
    );
    return retryWhileBusy(
      () =>
        this.ledger.run(companyId, { audit, timeoutMs: LEDGER_BATCH_TIMEOUT_MS }, async (tx) => {
          const findings = await this.confirm(tx, companyId, look.findings);
          const at = clock();
          // Before this run ends: the state it is compared with is the one of the runs before it.
          const noticeIds = await this.tellNew(tx, companyId, findings, at, scope?.actorId ?? null);
          await tx.ledgerIntegrityFinding.createMany({
            data: findings.map((finding) => ({
              runId: run.id,
              companyId,
              checkType: finding.checkType,
              journalEntryId: finding.journalEntryId,
              periodId: finding.periodId,
              fiscalYearId: finding.fiscalYearId,
              missingSeq: finding.missingSeq,
              storedValue: finding.storedValue,
              computedValue: finding.computedValue,
            })),
          });
          await this.runs.finishIntegrity(tx, run, {
            entriesChecked: look.entriesChecked,
            periodsChecked: look.periodsChecked,
            findingCount: findings.length,
            at,
          });
          return { result: findings.length, auditEntries: [], noticeIds };
        }),
      { patienceMs: scope?.patienceMs },
    );
  }

  private async lookAt(tx: TTx, companyId: string, periodId?: string): Promise<ILedgerLook> {
    const entries = await this.checkEntries(tx, companyId, periodId);
    const lockedPeriodIds = await this.findSealedPeriodIds(tx, companyId, periodId);
    return {
      entriesChecked: entries.count,
      periodsChecked: lockedPeriodIds.length,
      findings: [
        ...entries.findings,
        ...(await this.checkPeriods(tx, companyId, lockedPeriodIds)),
        // The numbers follow one another over the whole year, not over a period.
        ...(periodId === undefined ? await this.checkNumbers(tx, companyId) : []),
      ],
    };
  }

  /** The findings that still stand, each looked at again. The caller holds the books. */
  private async confirm(
    tx: TTx,
    companyId: string,
    candidates: readonly ILedgerFinding[],
  ): Promise<ILedgerFinding[]> {
    const ofType = (checkType: ELedgerCheckType): ILedgerFinding[] =>
      candidates.filter((candidate) => candidate.checkType === checkType);
    const entryIds = ofType(ELedgerCheckType.EntryChecksum).flatMap(({ journalEntryId }) =>
      journalEntryId === null ? [] : [journalEntryId],
    );
    const periodIds = ofType(ELedgerCheckType.PeriodChecksum).flatMap(({ periodId }) =>
      periodId === null ? [] : [periodId],
    );
    const findings: ILedgerFinding[] = [];
    for (const ids of chunk(entryIds, BATCH_SIZE)) {
      const entries = await tx.journalEntry.findMany({
        where: { companyId, id: { in: ids }, status: { in: CHECKED_STATUSES } },
        orderBy: [{ fiscalYearId: 'asc' }, { entryNumberSeq: 'asc' }],
        select: CHECKED_ENTRY_SELECT,
      });
      findings.push(...entries.flatMap(checkEntry));
    }
    findings.push(...(await this.checkPeriods(tx, companyId, periodIds)));
    if (ofType(ELedgerCheckType.NumberGap).length > 0) {
      findings.push(...(await this.checkNumbers(tx, companyId)));
    }
    return findings;
  }

  private async checkEntries(
    tx: TTx,
    companyId: string,
    periodId?: string,
  ): Promise<{ count: number; findings: ILedgerFinding[] }> {
    const findings: ILedgerFinding[] = [];
    let count = 0;
    let lastId = '';
    for (;;) {
      const entries: TCheckedEntry[] = await tx.journalEntry.findMany({
        where: { companyId, periodId, status: { in: CHECKED_STATUSES }, id: { gt: lastId } },
        orderBy: { id: 'asc' },
        take: BATCH_SIZE,
        select: CHECKED_ENTRY_SELECT,
      });
      const last = entries.at(-1);
      if (last === undefined) {
        return { count, findings };
      }
      lastId = last.id;
      count += entries.length;
      findings.push(...entries.flatMap(checkEntry));
    }
  }

  /** The locked periods that kept a checksum when FIN-02 locked them. */
  private async findSealedPeriodIds(
    tx: TTx,
    companyId: string,
    periodId?: string,
  ): Promise<string[]> {
    const periods = await tx.accountingPeriod.findMany({
      where: {
        id: periodId,
        companyId,
        status: LockStatus.LOCKED,
        isPreLocked: false,
        ledgerHash: { not: null },
      },
      orderBy: { startDate: 'asc' },
      select: { id: true },
    });
    return periods.map(({ id }) => id);
  }

  /** Each against what `readPeriodChecksum` makes of its entries and of the period before it. */
  private async checkPeriods(
    tx: TTx,
    companyId: string,
    periodIds: readonly string[],
  ): Promise<ILedgerFinding[]> {
    if (periodIds.length === 0) {
      return [];
    }
    // One opened again since the snapshot has no checksum to compare with until it is locked.
    const periods = await tx.accountingPeriod.findMany({
      where: {
        companyId,
        id: { in: [...periodIds] },
        status: LockStatus.LOCKED,
        ledgerHash: { not: null },
      },
      orderBy: { startDate: 'asc' },
      select: { id: true, fiscalYearId: true, startDate: true, ledgerHash: true },
    });
    const findings: ILedgerFinding[] = [];
    for (const { id, fiscalYearId, startDate, ledgerHash } of periods) {
      const computed = await readPeriodChecksum(tx, companyId, { id, startDate });
      if (computed !== ledgerHash) {
        findings.push({
          checkType: ELedgerCheckType.PeriodChecksum,
          journalEntryId: null,
          entryNumber: null,
          periodId: id,
          fiscalYearId,
          missingSeq: null,
          storedValue: ledgerHash,
          computedValue: computed,
        });
      }
    }
    return findings;
  }

  /** The entry numbers of each fiscal year that no entry has and no incident accepted. */
  private async checkNumbers(tx: TTx, companyId: string): Promise<ILedgerFinding[]> {
    const years = await tx.fiscalYear.findMany({
      where: { companyId },
      orderBy: { startDate: 'asc' },
      select: {
        id: true,
        periods: { orderBy: { startDate: 'asc' }, take: 1, select: { id: true } },
      },
    });
    const findings: ILedgerFinding[] = [];
    for (const { id: fiscalYearId, periods } of years) {
      const missing = await this.numbering.findEntryNumberGaps(tx, companyId, fiscalYearId);
      if (missing.length === 0) {
        continue;
      }
      const entries = await tx.journalEntry.findMany({
        where: { companyId, fiscalYearId, entryNumberSeq: { not: null } },
        orderBy: { entryNumberSeq: 'asc' },
        select: { entryNumberSeq: true, entryNumber: true, periodId: true },
      });
      const numbered = entries.flatMap(({ entryNumberSeq, ...entry }) =>
        entryNumberSeq === null ? [] : [{ ...entry, entryNumberSeq }],
      );
      findings.push(
        ...placeNumberGaps(missing, numbered, periods[0]?.id ?? null).map((gap) => ({
          checkType: ELedgerCheckType.NumberGap,
          journalEntryId: null,
          entryNumber: gap.missingNumber,
          periodId: gap.periodId,
          fiscalYearId,
          missingSeq: gap.missingSeq,
          storedValue: null,
          computedValue: null,
        })),
      );
    }
    return findings;
  }

  /** A type found while none of it was open: what opens an incident, told once (P4-S3). */
  private async tellNew(
    tx: TTx,
    companyId: string,
    findings: readonly ILedgerFinding[],
    at: Date,
    actorId: string | null,
  ): Promise<string[]> {
    if (findings.length === 0) {
      return [];
    }
    const noticeIds: string[] = [];
    for (const state of await this.incidents.readStates(tx, companyId)) {
      const found = findings.filter(({ checkType }) => checkType === state.checkType);
      if (found.length === 0 || state.incident !== null) {
        continue;
      }
      noticeIds.push(
        ...(await this.notices.recordTampering(tx, {
          companyId,
          checkType: state.checkType,
          periodIds: found.flatMap(({ periodId }) => (periodId === null ? [] : [periodId])),
          detectedAt: at,
          lastMatchedAt: state.lastMatchedAt,
          entryNumbers: found.flatMap(({ entryNumber }) =>
            entryNumber === null ? [] : [entryNumber],
          ),
          actorId,
        })),
      );
    }
    return noticeIds;
  }
}
