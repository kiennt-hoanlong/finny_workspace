import { ELockStatus } from '@finny/shared';
import { toAccountingPeriodView, toFiscalYearView, TFiscalYearRow } from './fiscal-year.view';

const day = (date: string): Date => new Date(`${date}T00:00:00Z`);
const period = (status: ELockStatus, lockEvents = 0) => ({ status, _count: { lockEvents } });

const row = (rest: Partial<TFiscalYearRow> = {}): TFiscalYearRow => ({
  id: 'fy-2025',
  companyId: 'hl',
  year: 2025,
  startDate: day('2025-01-01'),
  endDate: day('2025-12-31'),
  status: ELockStatus.Open,
  taxNoticeNo: null,
  taxNoticeDate: null,
  taxNoticeFile: null,
  fsIssuedOn: null,
  fsFile: null,
  updatedAt: new Date('2026-12-17T02:00:00Z'),
  periods: [
    ...Array.from({ length: 6 }, () => period(ELockStatus.Locked)),
    ...Array.from({ length: 6 }, () => period(ELockStatus.Open)),
  ],
  ...rest,
});

describe('toFiscalYearView', () => {
  it('H04: counts the locked periods; periods locked from the start lock no field', () => {
    expect(toFiscalYearView(row(), { id: 'fy-2025', firstPeriodStart: day('2025-07-01') })).toEqual(
      {
        id: 'fy-2025',
        year: 2025,
        startDate: '2025-01-01',
        endDate: '2025-12-31',
        status: ELockStatus.Open,
        periodCount: 12,
        lockedPeriodCount: 6,
        taxNoticeNo: null,
        taxNoticeDate: null,
        taxNoticeFile: null,
        fsIssuedOn: null,
        fsFile: null,
        isFirstYear: true,
        firstPeriodStart: '2025-07-01',
        areDatesLocked: false,
        isFirstPeriodLocked: false,
        updatedAt: new Date('2026-12-17T02:00:00Z'),
      },
    );
  });

  it('H15 (QT-15 c, QT-14.1 e): a period locked or reopened once locks the dates', () => {
    const locked = row({ periods: [period(ELockStatus.Open, 2), period(ELockStatus.Open)] });

    expect(
      toFiscalYearView(locked, { id: 'fy-2025', firstPeriodStart: day('2025-01-01') }),
    ).toMatchObject({ areDatesLocked: true, isFirstPeriodLocked: true });
  });

  it('only the first year of the company shows the first period kept on Finny', () => {
    const later = row({ id: 'fy-2026', year: 2026 });

    expect(
      toFiscalYearView(later, { id: 'fy-2025', firstPeriodStart: day('2025-07-01') }),
    ).toMatchObject({ isFirstYear: false, firstPeriodStart: null });
  });

  it('H05, H09: the files by name and size, the dates as calendar days', () => {
    const file = { id: 'f-1', fileName: 'bctc-2025.pdf', sizeBytes: 1024 };
    const view = toFiscalYearView(
      row({ taxNoticeDate: day('2025-07-15'), fsIssuedOn: day('2026-03-20'), fsFile: file }),
      { id: 'fy-2025', firstPeriodStart: null },
    );

    expect(view).toMatchObject({
      taxNoticeDate: '2025-07-15',
      fsIssuedOn: '2026-03-20',
      fsFile: file,
    });
  });
});

describe('toAccountingPeriodView', () => {
  it('H02 (QT-14.1 c): a period locked from the start has nobody who locked it', () => {
    expect(
      toAccountingPeriodView({
        id: 'p-1',
        number: 1,
        startDate: day('2025-01-01'),
        endDate: day('2025-01-31'),
        status: ELockStatus.Locked,
        isPreLocked: true,
        lockedBy: null,
        lockedAt: null,
      }),
    ).toEqual({
      id: 'p-1',
      number: 1,
      startDate: '2025-01-01',
      endDate: '2025-01-31',
      status: ELockStatus.Locked,
      isPreLocked: true,
      lockedByName: null,
      lockedAt: null,
    });
  });
});
