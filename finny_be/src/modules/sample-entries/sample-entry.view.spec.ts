import { ECatalogStatus } from '@finny/shared';
import { toSampleEntryView, TSampleEntryRow } from './sample-entry.view';

const row = (count: TSampleEntryRow['_count']): TSampleEntryRow => ({
  id: 'se-1',
  code: 'NV057',
  name: 'Thuê văn phòng',
  voucherTypeId: null,
  expenseItemId: null,
  description: null,
  keywords: null,
  isSeeded: false,
  status: ECatalogStatus.Active,
  updatedAt: new Date('2027-01-12T03:05:00.000Z'),
  voucherType: null,
  expenseItem: null,
  lines: [],
  _count: count,
});

describe('toSampleEntryView', () => {
  it('says the entry is used once an entry of FIN-13 points to it (Xóa 2b)', () => {
    expect(toSampleEntryView(row({ journalEntries: 1, cashFlowMappings: 0 })).isUsed).toBe(true);
  });

  it('says an entry nothing points to is not used', () => {
    expect(toSampleEntryView(row({ journalEntries: 0, cashFlowMappings: 0 })).isUsed).toBe(false);
  });
});
