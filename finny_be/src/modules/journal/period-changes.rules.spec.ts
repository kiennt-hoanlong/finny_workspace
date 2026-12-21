import { EJournalRevisionKind } from '@finny/shared';
import { EPeriodChange, findPeriodChange, IEntryTimeline } from './period-changes.rules';

const { Amend, Cancel } = EJournalRevisionKind;

const JANUARY = 'january';
const FEBRUARY = 'february';

/** Locked on 10/02, opened again, locked again on 20/02. */
const window = {
  periodId: JANUARY,
  from: new Date('2027-02-10T03:00:00.000Z'),
  to: new Date('2027-02-20T03:00:00.000Z'),
};

const on = (day: number): Date => new Date(Date.UTC(2027, 1, day, 9));

const revision = (
  kind: IEntryTimeline['revisions'][number]['kind'],
  day: number,
  previousPeriodId: string,
  previousPostedDay: number,
): IEntryTimeline['revisions'][number] => ({
  kind,
  editedAt: on(day),
  previousPeriodId,
  previousPostedAt: on(previousPostedDay),
});

const stayed = { movedFromPeriodId: null, movedToPeriodId: null };

describe('findPeriodChange (FIN-02 QT-22 e)', () => {
  it.each<[string, IEntryTimeline, ReturnType<typeof findPeriodChange>]>([
    ['posted before the first lock', { periodId: JANUARY, postedAt: on(5), revisions: [] }, null],
    [
      'posted between the locks',
      { periodId: JANUARY, postedAt: on(12), revisions: [] },
      { change: EPeriodChange.Added, ...stayed },
    ],
    [
      'posted at the very moment of the second lock',
      { periodId: JANUARY, postedAt: window.to, revisions: [] },
      { change: EPeriodChange.Added, ...stayed },
    ],
    [
      'posted at the very moment of the first lock',
      { periodId: JANUARY, postedAt: window.from, revisions: [] },
      null,
    ],
    [
      'posted between the locks in another period',
      { periodId: FEBRUARY, postedAt: on(12), revisions: [] },
      null,
    ],
    ['still a draft', { periodId: JANUARY, postedAt: null, revisions: [] }, null],
    [
      'amended in place',
      { periodId: JANUARY, postedAt: on(12), revisions: [revision(Amend, 12, JANUARY, 5)] },
      { change: EPeriodChange.Amended, ...stayed },
    ],
    [
      'amended before the first lock only',
      { periodId: JANUARY, postedAt: on(8), revisions: [revision(Amend, 8, JANUARY, 5)] },
      null,
    ],
    [
      'posted and amended between the locks: added once',
      { periodId: JANUARY, postedAt: on(13), revisions: [revision(Amend, 13, JANUARY, 12)] },
      { change: EPeriodChange.Added, ...stayed },
    ],
    [
      'amended, then cancelled',
      {
        periodId: JANUARY,
        postedAt: on(12),
        revisions: [revision(Amend, 12, JANUARY, 5), revision(Cancel, 14, JANUARY, 12)],
      },
      { change: EPeriodChange.Cancelled, ...stayed },
    ],
    [
      'moved to the next period',
      { periodId: FEBRUARY, postedAt: on(12), revisions: [revision(Amend, 12, JANUARY, 5)] },
      { change: EPeriodChange.Amended, movedFromPeriodId: null, movedToPeriodId: FEBRUARY },
    ],
    [
      'moved in from the next period',
      { periodId: JANUARY, postedAt: on(12), revisions: [revision(Amend, 12, FEBRUARY, 5)] },
      { change: EPeriodChange.Amended, movedFromPeriodId: FEBRUARY, movedToPeriodId: null },
    ],
    [
      'moved away and back: amended in place, as a whole',
      {
        periodId: JANUARY,
        postedAt: on(14),
        revisions: [revision(Amend, 12, JANUARY, 5), revision(Amend, 14, FEBRUARY, 12)],
      },
      { change: EPeriodChange.Amended, ...stayed },
    ],
    [
      'posted here and moved away between the locks: nothing is left of it',
      { periodId: FEBRUARY, postedAt: on(13), revisions: [revision(Amend, 13, JANUARY, 12)] },
      null,
    ],
    [
      'moved away before the first lock, then amended elsewhere',
      {
        periodId: FEBRUARY,
        postedAt: on(12),
        revisions: [revision(Amend, 8, JANUARY, 5), revision(Amend, 12, FEBRUARY, 8)],
      },
      null,
    ],
    [
      'cancelled after moving to the next period',
      {
        periodId: FEBRUARY,
        postedAt: on(12),
        revisions: [revision(Amend, 12, JANUARY, 5), revision(Cancel, 14, FEBRUARY, 12)],
      },
      { change: EPeriodChange.Amended, movedFromPeriodId: null, movedToPeriodId: FEBRUARY },
    ],
  ])('%s', (_what, timeline, expected) => {
    expect(findPeriodChange(timeline, window)).toEqual(expected);
  });
});
