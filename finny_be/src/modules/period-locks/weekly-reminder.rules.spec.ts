import { composeFsOverdue, composePeriodOverdue } from './weekly-reminder.rules';

describe('composePeriodOverdue (QT-86 a, b, d)', () => {
  const january2027 = {
    periodEndDate: '2027-01-31',
    deadlineDay: 20,
    lastReopenedOn: null,
    reactivatedOn: null,
  };

  it('H31: on 01/03/2027 the period of 01/2027 is 9 days past 20/02/2027', () => {
    expect(composePeriodOverdue({ ...january2027, today: '2027-03-01' })).toEqual({
      deadline: '2027-02-20',
      overdueDays: 9,
    });
  });

  it('E12: 2 days on 22/02, nothing on 15/02 or on the deadline itself', () => {
    expect(composePeriodOverdue({ ...january2027, today: '2027-02-22' })?.overdueDays).toBe(2);
    expect(composePeriodOverdue({ ...january2027, today: '2027-02-15' })).toBeNull();
    expect(composePeriodOverdue({ ...january2027, today: '2027-02-20' })).toBeNull();
  });

  it('E15: "Hạn khóa kỳ" on the 15th', () => {
    expect(
      composePeriodOverdue({ ...january2027, deadlineDay: 15, today: '2027-02-15' }),
    ).toBeNull();
    expect(composePeriodOverdue({ ...january2027, deadlineDay: 15, today: '2027-02-22' })).toEqual({
      deadline: '2027-02-15',
      overdueDays: 7,
    });
  });

  it('E11: a reopened period counts from its new deadline', () => {
    expect(
      composePeriodOverdue({
        periodEndDate: '2027-03-31',
        deadlineDay: 20,
        lastReopenedOn: '2027-05-10',
        reactivatedOn: null,
        today: '2027-05-24',
      }),
    ).toEqual({ deadline: '2027-05-20', overdueDays: 4 });
  });

  it('E13: counted from the day the company is active again, when that is later', () => {
    const july = {
      periodEndDate: '2027-07-31',
      deadlineDay: 20,
      lastReopenedOn: null,
      reactivatedOn: '2027-09-10',
    };

    expect(composePeriodOverdue({ ...july, today: '2027-09-13' })).toEqual({
      deadline: '2027-08-20',
      overdueDays: 3,
    });
    expect(composePeriodOverdue({ ...july, today: '2027-09-10' })).toBeNull();
  });

  it('E17: a period of the catch-up months is never overdue', () => {
    expect(
      composePeriodOverdue({ ...january2027, periodEndDate: '2026-12-31', today: '2027-03-01' }),
    ).toBeNull();
  });
});

describe('composeFsOverdue (QT-87 e, 4.3 ngoại lệ 3d)', () => {
  const year2027 = { yearEndDate: '2027-12-31', days: 90, reactivatedOn: null };

  it('E16: day 90 is not yet overdue, day 91 is', () => {
    expect(composeFsOverdue({ ...year2027, today: '2028-03-30' })).toBe(false);
    expect(composeFsOverdue({ ...year2027, today: '2028-03-31' })).toBe(true);
  });

  it('E16: with the parameter at 30, day 31 is overdue', () => {
    expect(composeFsOverdue({ ...year2027, days: 30, today: '2028-01-30' })).toBe(false);
    expect(composeFsOverdue({ ...year2027, days: 30, today: '2028-01-31' })).toBe(true);
  });

  it('E17: a year of the catch-up months is never reminded', () => {
    expect(composeFsOverdue({ ...year2027, yearEndDate: '2026-12-31', today: '2028-01-01' })).toBe(
      false,
    );
  });

  it('counts again from the day the company is active again', () => {
    expect(
      composeFsOverdue({ ...year2027, reactivatedOn: '2028-04-10', today: '2028-04-10' }),
    ).toBe(false);
    expect(
      composeFsOverdue({ ...year2027, reactivatedOn: '2028-04-10', today: '2028-04-11' }),
    ).toBe(true);
  });
});
