import { ELedgerCheckType, ILedgerIncident, ILedgerIntegrity } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma, ReconciliationRunStatus } from '@prisma/client';
import { fromDateColumn } from '../../database/date-column';
import { PrismaService } from '../../database/prisma.service';

type TTx = Prisma.TransactionClient;

/**
 * A check of the whole company that ended. One of a single period says nothing of the others, so it
 * closes no incident; what it finds opens one as a night does (FIN-02 QT-22 g).
 */
const WHOLE_CHECK_DONE = {
  periodId: null,
  status: ReconciliationRunStatus.DONE,
} satisfies Prisma.LedgerIntegrityRunWhereInput;

export interface ICheckTypeState {
  checkType: ELedgerCheckType;
  /** When the last check that found nothing of this type ended; `null` when there was none. */
  lastMatchedAt: Date | null;
  incident: ILedgerIncident | null;
}

/**
 * The tampering incidents of a company (QT-31 f). THE SEAM WITH FIN-21, which owns the incidents
 * and has no table yet: until it does, what the checks found stands for them. An incident of a type
 * is open from the first check that found something of it, after the last nightly one that did not;
 * so there is one a type at most, a second night opens no other, and it closes on its own once a
 * night finds nothing of it. Nobody can resolve one here.
 *
 * When FIN-21 has its table, the check opens an incident there and keeps its id in
 * `ledger_integrity_findings.incidentId`, and `findOpen` reads those not resolved yet, the concluded
 * ones too: they still hold the company back. `GET /ledger/integrity`, the refusal of a
 * recalculation and the locking of a period all read them from here. What they cannot take as they
 * are: an incident of the audit log chain has no period, which `ILedgerIncident` asks for (UC 4.13,
 * 11a).
 *
 * Left for then too, as nothing is ever concluded here: what a check finds beyond what the incident
 * lists (another entry, missing number or period) is added to it, and one already concluded opens
 * again and the chief accountant is told again (QT-31 f, FIN-21 4.11 A1). A finding already keeps
 * what to compare (`journalEntryId`, `periodId`, `missingSeq` with `fiscalYearId`), but the check
 * says nothing of a type that has an incident (`tellNew`): it will have to hand those findings over
 * as well.
 */
@Injectable()
export class LedgerIncidentsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Route 7.6, for the notice above every book (UC 4.7, 2b). */
  async readIntegrity(companyId: string): Promise<ILedgerIntegrity> {
    const [lastRun, openIncidents] = await Promise.all([
      this.prisma.ledgerIntegrityRun.findFirst({
        where: { companyId, status: ReconciliationRunStatus.DONE, finishedAt: { not: null } },
        orderBy: { finishedAt: 'desc' },
        select: { kind: true, finishedAt: true },
      }),
      this.findOpen(this.prisma, companyId),
    ]);
    const finishedAt = lastRun?.finishedAt ?? null;
    return {
      lastRun:
        lastRun === null || finishedAt === null
          ? null
          : { kind: lastRun.kind, finishedAt: finishedAt.toISOString() },
      openIncidents,
    };
  }

  /** Those nobody has resolved, the oldest period first. */
  async findOpen(tx: TTx, companyId: string): Promise<ILedgerIncident[]> {
    const states = await this.readStates(tx, companyId);
    return states
      .flatMap(({ incident }) => (incident === null ? [] : [incident]))
      .sort((left, right) => left.period.startDate.localeCompare(right.period.startDate));
  }

  /** Where each type of check stands, as the checks that ended left it. */
  async readStates(tx: TTx, companyId: string): Promise<ICheckTypeState[]> {
    const states: ICheckTypeState[] = [];
    for (const checkType of Object.values(ELedgerCheckType)) {
      states.push(await this.readState(tx, companyId, checkType));
    }
    return states;
  }

  private async readState(
    tx: TTx,
    companyId: string,
    checkType: ELedgerCheckType,
  ): Promise<ICheckTypeState> {
    const matched = await tx.ledgerIntegrityRun.findFirst({
      where: { ...WHOLE_CHECK_DONE, companyId, findings: { none: { checkType } } },
      orderBy: { startedAt: 'desc' },
      select: { startedAt: true, finishedAt: true },
    });
    const opening = await tx.ledgerIntegrityFinding.findFirst({
      where: {
        companyId,
        checkType,
        run: {
          status: WHOLE_CHECK_DONE.status,
          ...(matched === null ? {} : { startedAt: { gt: matched.startedAt } }),
        },
      },
      orderBy: [{ run: { startedAt: 'asc' } }, { period: { startDate: 'asc' } }, { id: 'asc' }],
      select: {
        id: true,
        period: { select: { id: true, startDate: true, endDate: true } },
        run: { select: { startedAt: true, finishedAt: true } },
      },
    });
    const period = opening?.period ?? null;
    return {
      checkType,
      lastMatchedAt: matched?.finishedAt ?? null,
      incident:
        opening === null || period === null
          ? null
          : {
              id: opening.id,
              checkType,
              period: {
                id: period.id,
                startDate: fromDateColumn(period.startDate),
                endDate: fromDateColumn(period.endDate),
              },
              openedAt: (opening.run.finishedAt ?? opening.run.startedAt).toISOString(),
            },
    };
  }
}
