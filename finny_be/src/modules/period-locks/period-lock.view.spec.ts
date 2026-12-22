import { ELockStatus } from '@finny/shared';
import { TPeriodRow, toPeriodListRow } from './period-lock.view';

const day = (value: string): Date => new Date(`${value}T00:00:00Z`);

const rights = {
  canLock: false,
  canReopen: false,
  reopenNeedsApproval: false,
  canCheckLedger: false,
};

describe('toPeriodListRow', () => {
  it('H02 (QT-14.1 c): a period locked from the start has nobody who locked it, and no hash', () => {
    const period: TPeriodRow = {
      id: 'p-1',
      companyId: 'hl',
      fiscalYearId: 'y',
      number: 1,
      startDate: day('2025-01-01'),
      endDate: day('2025-01-31'),
      status: ELockStatus.Locked,
      isPreLocked: true,
      lockedBy: null,
      lockedAt: null,
      ledgerHash: null,
      fiscalYear: { year: 2025, fsIssuedOn: null, status: ELockStatus.Open },
    };

    expect(toPeriodListRow(period, null, rights)).toEqual({
      id: 'p-1',
      number: 1,
      startDate: '2025-01-01',
      endDate: '2025-01-31',
      status: ELockStatus.Locked,
      isPreLocked: true,
      lockedByName: null,
      lockedAt: null,
      ledgerHash: null,
      pendingReopen: null,
      rights,
    });
  });
});
