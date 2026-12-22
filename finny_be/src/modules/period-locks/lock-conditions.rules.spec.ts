import { ELedgerCheckType, EPeriodLockConditionCode } from '@finny/shared';
import {
  composeLockConditions,
  ILockConditionFacts,
  listUnmetForReminder,
} from './lock-conditions.rules';

const august = { periodId: 'p-08', fiscalYearId: 'y-2025', period: '2025-08' };

const reconciled = { runId: 'run-1', isFinished: true, discrepancyCount: 0 };

const incident = {
  id: 'inc-1',
  checkType: ELedgerCheckType.PeriodChecksum,
  period: { id: 'p-07', startDate: '2025-07-01', endDate: '2025-07-31' },
  openedAt: '2026-12-20T03:00:00.000Z',
};

const met: ILockConditionFacts = {
  period: '2025-09',
  earliestOpenBefore: null,
  draftCount: 0,
  companyName: 'Hoàn Long',
  hasChiefAccountant: true,
  reconciliation: reconciled,
  openIncidents: [],
};

const {
  PreviousPeriodsLocked,
  NoDraftEntries,
  BalancesReconciled,
  ChiefAccountantNamed,
  ExceptionReportSeen,
  NoOpenIncident,
} = EPeriodLockConditionCode;

describe('composeLockConditions (QT-66, UC 4.4 bước 3, 4, 3i)', () => {
  it('H03: six conditions numbered 1 to 6 in the order of the dialog, all met', () => {
    const conditions = composeLockConditions(met);

    expect(conditions.map(({ number, code }) => [number, code])).toEqual([
      [1, PreviousPeriodsLocked],
      [2, NoDraftEntries],
      [3, BalancesReconciled],
      [4, ChiefAccountantNamed],
      [5, ExceptionReportSeen],
      [6, NoOpenIncident],
    ]);
    expect(conditions.every((condition) => condition.isMet)).toBe(true);
    expect(conditions.every((condition) => condition.mentions.length === 0)).toBe(true);
  });

  it('R01, R02, 3i: (a) names the earliest earlier period still open and links to it', () => {
    const [first, second] = composeLockConditions({ ...met, earliestOpenBefore: august });

    expect(first).toEqual({
      number: 1,
      code: PreviousPeriodsLocked,
      isMet: false,
      mentions: ['2025-09', '2025-08'],
      isAwaitingSource: false,
      blockingPeriod: august,
    });
    expect(second).not.toHaveProperty('blockingPeriod');
  });

  it('R03: (b) names the period and how many drafts it holds', () => {
    const [, second] = composeLockConditions({ ...met, draftCount: 3 });

    expect(second).toMatchObject({ isMet: false, mentions: ['2025-09', '3'] });
  });

  it('R04: (f) names the company', () => {
    const fourth = composeLockConditions({ ...met, hasChiefAccountant: false })[3];

    expect(fourth).toMatchObject({ isMet: false, mentions: ['Hoàn Long'] });
  });

  it('R05, kiểm thêm 18: every unmet condition is reported, not only the first', () => {
    const conditions = composeLockConditions({
      ...met,
      earliestOpenBefore: august,
      draftCount: 1,
      hasChiefAccountant: false,
    });

    expect(conditions.filter((condition) => !condition.isMet).map(({ number }) => number)).toEqual([
      1, 2, 4,
    ]);
  });
});

describe('(d) and (h) from FIN-13 (QT-66 d, h)', () => {
  it('R36: a run that found differences names the company and how many, with the run', () => {
    const [, , third] = composeLockConditions({
      ...met,
      reconciliation: { ...reconciled, discrepancyCount: 2 },
    });

    expect(third).toEqual({
      number: 3,
      code: BalancesReconciled,
      isMet: false,
      mentions: ['Hoàn Long', '2'],
      isAwaitingSource: false,
      reconciliation: { runId: 'run-1', isFinished: true, discrepancyCount: 2 },
    });
  });

  it('R37: a run that did not finish names the period', () => {
    const [, , third] = composeLockConditions({
      ...met,
      reconciliation: { ...reconciled, isFinished: false },
    });

    expect(third).toMatchObject({ isMet: false, mentions: ['2025-09'] });
  });

  it('H03: a run that ended clean is met and still carries the run', () => {
    expect(composeLockConditions(met)[2]).toMatchObject({
      isMet: true,
      reconciliation: reconciled,
    });
  });

  it('R38, E38: an open incident, with (f) at once', () => {
    const conditions = composeLockConditions({
      ...met,
      hasChiefAccountant: false,
      openIncidents: [incident],
    });

    expect(conditions[5]).toEqual({
      number: 6,
      code: NoOpenIncident,
      isMet: false,
      mentions: ['Hoàn Long'],
      isAwaitingSource: false,
      openIncidents: [incident],
    });
    expect(conditions.filter(({ isMet }) => !isMet).map(({ number }) => number)).toEqual([4, 6]);
  });

  it('without a run (the weekly reminder) (d) is not judged', () => {
    expect(composeLockConditions({ ...met, reconciliation: null })[2]).toEqual({
      number: 3,
      code: BalancesReconciled,
      isMet: true,
      mentions: [],
      isAwaitingSource: false,
    });
  });

  it('(g) stays met, waiting for FIN-21', () => {
    expect(composeLockConditions(met)[4]).toMatchObject({
      code: ExceptionReportSeen,
      isMet: true,
      isAwaitingSource: true,
    });
  });
});

describe('listUnmetForReminder (QT-86 b, Bảng 3.1 dòng 5)', () => {
  it('H31: lists (a), (b), (f), (h) that are not met, never (d)', () => {
    const conditions = composeLockConditions({
      ...met,
      draftCount: 1,
      hasChiefAccountant: false,
      reconciliation: { ...reconciled, isFinished: false },
      openIncidents: [incident],
    });

    expect(listUnmetForReminder(conditions)).toEqual([
      NoDraftEntries,
      ChiefAccountantNamed,
      NoOpenIncident,
    ]);
  });
});
