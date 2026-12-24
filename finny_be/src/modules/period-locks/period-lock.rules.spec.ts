import { EApiErrorCode, ELockStatus, EPeriodLockAction } from '@finny/shared';
import { EPeriodChange } from '../journal/period-changes.rules';
import {
  composeLedgerChange,
  composeLockDeadline,
  composePeriodRights,
  composeRelockDeadline,
  findSealAt,
  findReopenRefusal,
  IReopenFacts,
  monthOf,
  needsReopenApproval,
  pairRelocks,
} from './period-lock.rules';

describe('monthOf', () => {
  it('names a period by its month', () => {
    expect(monthOf('2027-12-01')).toBe('2027-12');
  });
});

describe('findReopenRefusal (Mở lại 1c, 1b, 2b, 2a, in the order of the flow chart)', () => {
  const lastLocked: IReopenFacts = {
    period: '2026-03',
    status: ELockStatus.Locked,
    isPreLocked: false,
    hasPendingReopen: false,
    lastLocked: '2026-03',
    firstPeriod: '2025-07',
  };

  it('H11: the last period locked by someone reopens', () => {
    expect(findReopenRefusal(lastLocked)).toBeNull();
  });

  it('R15, E04: an open period', () => {
    expect(findReopenRefusal({ ...lastLocked, status: ELockStatus.Open })).toEqual({
      code: EApiErrorCode.PeriodNotLocked,
      mentions: ['2026-03'],
    });
  });

  it('R14: a request already waits', () => {
    expect(findReopenRefusal({ ...lastLocked, hasPendingReopen: true })).toEqual({
      code: EApiErrorCode.PeriodReopenPending,
      mentions: ['2026-03'],
    });
  });

  it('R17: a period locked from the start names the first period kept on Finny', () => {
    expect(
      findReopenRefusal({ ...lastLocked, period: '2025-06', isPreLocked: true, lastLocked: null }),
    ).toEqual({ code: EApiErrorCode.PeriodPreLocked, mentions: ['2025-06', '2025-07'] });
  });

  it('R16: a later period is locked, named', () => {
    expect(findReopenRefusal({ ...lastLocked, period: '2026-02' })).toEqual({
      code: EApiErrorCode.PeriodNotLastLocked,
      mentions: ['2026-03'],
    });
  });
});

describe('needsReopenApproval (QT-20.2 c, 4a)', () => {
  it('H19: a filled issue date and a caller who is not CEO send a request', () => {
    expect(needsReopenApproval({ fsIssuedOn: '2026-03-30', isCeo: false })).toBe(true);
  });

  it('H11, H23: no issue date, or a CEO, reopen at once', () => {
    expect(needsReopenApproval({ fsIssuedOn: null, isCeo: false })).toBe(false);
    expect(needsReopenApproval({ fsIssuedOn: '2026-03-30', isCeo: true })).toBe(false);
  });
});

describe('composeLockDeadline (QT-86 a)', () => {
  it('H31: day "Hạn khóa kỳ" of the month after the period', () => {
    expect(composeLockDeadline('2027-01-31', 20)).toBe('2027-02-20');
    expect(composeLockDeadline('2027-12-31', 15)).toBe('2028-01-15');
  });
});

describe('composeRelockDeadline (QT-86 d)', () => {
  it('E11: the first deadline day not before the reopening', () => {
    expect(composeRelockDeadline('2027-05-10', 20)).toBe('2027-05-20');
    expect(composeRelockDeadline('2027-09-16', 20)).toBe('2027-09-20');
    expect(composeRelockDeadline('2027-10-20', 20)).toBe('2027-10-20');
    expect(composeRelockDeadline('2027-05-25', 20)).toBe('2027-06-20');
  });
});

describe('pairRelocks (Lịch sử bước 2)', () => {
  const event = (id: string, action: EPeriodLockAction) => ({ id, action });

  it('H43, E42: each lock with the lock right before it; reopenings and the first lock have none', () => {
    const pairs = pairRelocks([
      event('l3', EPeriodLockAction.Lock),
      event('r2', EPeriodLockAction.Reopen),
      event('l2', EPeriodLockAction.Lock),
      event('r1', EPeriodLockAction.Reopen),
      event('l1', EPeriodLockAction.Lock),
    ]);

    expect(pairs.map(({ lock, previous }) => [lock.id, previous.id])).toEqual([
      ['l3', 'l2'],
      ['l2', 'l1'],
    ]);
  });
});

describe('composeLedgerChange (QT-22 e, issue #54)', () => {
  const previous = {
    ledgerHash: 'a',
    occurredAt: new Date('2026-04-01T00:00:00Z'),
    chainedTo: 'p',
  };
  const again = { ledgerHash: 'b', chainedTo: 'p' };
  const entries = [
    { entryNumber: 'BT-2025-00003', change: EPeriodChange.Cancelled },
    { entryNumber: 'BT-2025-00001', change: EPeriodChange.Amended },
    { entryNumber: 'BT-2025-00009', change: EPeriodChange.Added },
  ];

  it('H18: the same hash is no change, whatever was amended and amended back', () => {
    expect(composeLedgerChange(previous, { ...again, ledgerHash: 'a' }, entries)).toBeNull();
  });

  it('H42: another hash with no entry of the period changed comes from the period before', () => {
    expect(composeLedgerChange(previous, { ...again, chainedTo: 'q' }, [])).toBeNull();
  });

  it('H16, H17: another hash and entries of the period changed: the entry numbers', () => {
    expect(composeLedgerChange(previous, { ...again, chainedTo: 'q' }, entries)).toEqual({
      previousLockedAt: '2026-04-01T00:00:00.000Z',
      added: ['BT-2025-00009'],
      amended: ['BT-2025-00001'],
      cancelled: ['BT-2025-00003'],
    });
  });

  it('an entry without a number is not counted', () => {
    expect(
      composeLedgerChange(previous, { ...again, chainedTo: 'q' }, [
        { entryNumber: null, change: EPeriodChange.Added },
      ]),
    ).toBeNull();
  });

  it('H46: another hash on the same hash before it, no entry known to have changed: told, with no list', () => {
    expect(composeLedgerChange(previous, again, [])).toEqual({
      previousLockedAt: '2026-04-01T00:00:00.000Z',
      added: [],
      amended: [],
      cancelled: [],
    });
  });

  it('the first lock of a period has nothing to differ from', () => {
    expect(composeLedgerChange(null, again, entries)).toBeNull();
  });
});

describe('findSealAt: the hash of a period as the one after it was locked', () => {
  const sealed = (ledgerHash: string, day: number) => ({
    ledgerHash,
    occurredAt: new Date(Date.UTC(2026, 3, day)),
  });
  const seals = [sealed('c', 5), sealed('b', 3), sealed('a', 1)];

  it.each([
    [6, 'c'],
    [5, 'c'],
    [4, 'b'],
    [2, 'a'],
  ])('on April %i', (day, hash) => {
    expect(findSealAt(seals, new Date(Date.UTC(2026, 3, day)))).toBe(hash);
  });

  it('none: never locked on Finny (the first period)', () => {
    expect(findSealAt([], new Date())).toBeNull();
    expect(findSealAt(seals, new Date(Date.UTC(2026, 2, 1)))).toBeNull();
  });
});

describe('composePeriodRights (bước 1, QT-67, kiểm thêm 3, 9, 12)', () => {
  const facts = {
    status: ELockStatus.Locked,
    isPreLocked: false,
    isLastLocked: true,
    hasPendingReopen: false,
    isCompanyActive: true,
    mayLock: true,
    mayReopen: true,
    reopenNeedsApproval: false,
  };

  it('H11: the last locked period may be reopened and checked, not locked', () => {
    expect(composePeriodRights(facts)).toEqual({
      canLock: false,
      canReopen: true,
      reopenNeedsApproval: false,
      canCheckLedger: true,
    });
  });

  it('H01, H34: an open period may be locked by whoever holds the cell', () => {
    expect(composePeriodRights({ ...facts, status: ELockStatus.Open })).toMatchObject({
      canLock: true,
      canReopen: false,
      canCheckLedger: false,
    });
    expect(
      composePeriodRights({ ...facts, status: ELockStatus.Open, mayLock: false }).canLock,
    ).toBe(false);
  });

  it('H02, R14, R16: locked from the start, waiting for a request, or not the last: no reopening', () => {
    expect(composePeriodRights({ ...facts, isPreLocked: true })).toMatchObject({
      canReopen: false,
      canCheckLedger: false,
    });
    expect(composePeriodRights({ ...facts, hasPendingReopen: true }).canReopen).toBe(false);
    expect(composePeriodRights({ ...facts, isLastLocked: false }).canReopen).toBe(false);
    expect(composePeriodRights({ ...facts, mayReopen: false }).canReopen).toBe(false);
  });

  it('R10: an inactive company is only looked at', () => {
    expect(composePeriodRights({ ...facts, isCompanyActive: false })).toMatchObject({
      canLock: false,
      canReopen: false,
      canCheckLedger: true,
    });
  });
});
