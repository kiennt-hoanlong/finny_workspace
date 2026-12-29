import { EPeriodLockAction } from '@finny/shared';
import {
  composeCountedPartnerOf,
  IPartnerMergeFacts,
  IPartnerMergeStep,
  IPeriodLockChange,
} from './partner-merge-scope.rules';

const { Lock, Reopen, Rebaseline } = EPeriodLockAction;

const DECEMBER = '2026-12';
const JANUARY = '2027-01';
const FEBRUARY = '2027-02';

const noonOf = (day: string): Date => new Date(`${day}T12:00:00+07:00`);
const change = (action: EPeriodLockAction, periodId: string, day: string): IPeriodLockChange => ({
  periodId,
  action,
  at: noonOf(day),
});
const merge = (mergedId: string, keptId: string, day: string): IPartnerMergeStep => ({
  mergedId,
  keptId,
  at: noonOf(day),
});

/** The example of QT-37: DT00131 into DT00125 on 12/01/2027, December locked, January open. */
const MERGE = merge('DT00131', 'DT00125', '2027-01-12');
const DECEMBER_LOCKED = change(Lock, DECEMBER, '2027-01-10');

/** That merge in a view of December, but for what `over` says. */
const countedIn = (over: Partial<IPartnerMergeFacts>): ((partnerId: string) => string) =>
  composeCountedPartnerOf({
    steps: [MERGE],
    periodIds: [DECEMBER],
    isWithinPeriods: true,
    lockChanges: [DECEMBER_LOCKED],
    ...over,
  });

describe('composeCountedPartnerOf (QT-37, FIN-03 QT-13.4 b)', () => {
  it.each<[string, string[], IPeriodLockChange[], string]>([
    ['the period locked at the merge', [DECEMBER], [DECEMBER_LOCKED], 'DT00131'],
    ['the period open at the merge', [JANUARY], [DECEMBER_LOCKED], 'DT00125'],
    [
      'that period once it is locked too',
      [JANUARY],
      [DECEMBER_LOCKED, change(Lock, JANUARY, '2027-02-05')],
      'DT00125',
    ],
    [
      'the locked period, reopened since',
      [DECEMBER],
      [DECEMBER_LOCKED, change(Reopen, DECEMBER, '2027-02-10')],
      'DT00131',
    ],
    [
      'the locked period, reopened and locked again since',
      [DECEMBER],
      [
        change(Lock, DECEMBER, '2027-02-11'),
        change(Reopen, DECEMBER, '2027-02-10'),
        DECEMBER_LOCKED,
      ],
      'DT00131',
    ],
    ['both periods, one of them open', [DECEMBER, JANUARY], [DECEMBER_LOCKED], 'DT00125'],
    [
      'both periods, both locked at the merge',
      [DECEMBER, JANUARY],
      [DECEMBER_LOCKED, change(Lock, JANUARY, '2027-01-11')],
      'DT00131',
    ],
    ['a period opened after the merge', [FEBRUARY], [DECEMBER_LOCKED], 'DT00125'],
    [
      'a period locked, then reopened before the merge',
      [DECEMBER],
      // The history comes in any order.
      [change(Reopen, DECEMBER, '2027-01-11'), DECEMBER_LOCKED],
      'DT00125',
    ],
    ['a period without a history: its company had not locked it', [DECEMBER], [], 'DT00125'],
    [
      'a locked period given a new hash before the merge',
      [DECEMBER],
      [DECEMBER_LOCKED, change(Rebaseline, DECEMBER, '2027-01-11')],
      'DT00131',
    ],
  ])('counts DT00131 in %s', (_view, periodIds, lockChanges, expected) => {
    const countedOf = countedIn({ periodIds, lockChanges });

    expect(countedOf('DT00131')).toBe(expected);
    expect(countedOf('DT00125')).toBe('DT00125');
    expect(countedOf('DT00200')).toBe('DT00200');
  });

  it.each([
    ['a locked period and a day in no period', [DECEMBER]],
    ['days in no period only', []],
  ])('counts DT00131 for the partner kept in %s', (_view, periodIds) => {
    expect(countedIn({ periodIds, isWithinPeriods: false })('DT00131')).toBe('DT00125');
  });

  it('counts a merge that nothing says the time of, in a locked period too', () => {
    const countedOf = countedIn({
      steps: [{ ...MERGE, at: null }, merge('DT00141', 'DT00131', '2027-01-12')],
    });

    expect(['DT00141', 'DT00131'].map(countedOf)).toEqual(['DT00125', 'DT00125']);
  });

  it('comes to an end on rows that lead in a circle', () => {
    const countedOf = countedIn({
      steps: [MERGE, merge('DT00125', 'DT00131', '2027-01-13')],
      lockChanges: [],
    });

    expect(['DT00125', 'DT00131']).toContain(countedOf('DT00131'));
  });

  describe('merges that follow one another (FIN-03 QT-13.5)', () => {
    const steps = [MERGE, merge('DT00141', 'DT00131', '2026-12-20')];

    it.each<[string, string[], IPeriodLockChange[], [string, string]]>([
      [
        'a period locked between the two merges',
        [DECEMBER],
        [DECEMBER_LOCKED],
        ['DT00131', 'DT00131'],
      ],
      ['a period open at both', [JANUARY], [DECEMBER_LOCKED], ['DT00125', 'DT00125']],
      ['the two periods together', [DECEMBER, JANUARY], [DECEMBER_LOCKED], ['DT00125', 'DT00125']],
      [
        'a period locked at both',
        [DECEMBER],
        [change(Lock, DECEMBER, '2026-12-19')],
        ['DT00141', 'DT00131'],
      ],
      [
        'a period locked at the first merge and open at the second',
        [DECEMBER],
        [change(Lock, DECEMBER, '2026-12-19'), change(Reopen, DECEMBER, '2027-01-05')],
        ['DT00125', 'DT00125'],
      ],
    ])('counts DT00141 and DT00131 in %s', (_view, periodIds, lockChanges, expected) => {
      const countedOf = countedIn({ steps, periodIds, lockChanges });

      expect(['DT00141', 'DT00131'].map(countedOf)).toEqual(expected);
    });
  });
});
