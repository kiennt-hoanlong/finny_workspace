import { EJournalEntryStatus } from '@finny/shared';
import {
  composeMissingNumber,
  computePeriodChecksum,
  FIRST_PERIOD_CHECKSUM,
  IPeriodChecksumEntry,
  placeNumberGaps,
} from './ledger-integrity.rules';

describe('computePeriodChecksum (QT-31 b)', () => {
  const entries: IPeriodChecksumEntry[] = [
    { entryNumber: 'BT-2027-00001', status: EJournalEntryStatus.Posted, checksum: 'a'.repeat(64) },
    { entryNumber: 'BT-2027-00002', status: EJournalEntryStatus.Cancelled, checksum: null },
  ];
  const [first, second] = entries as [IPeriodChecksumEntry, IPeriodChecksumEntry];

  /** Kept in `ledgerHash` for years: a change of the form must be a new version, not a new value. */
  it('keeps its form', () => {
    expect(computePeriodChecksum(FIRST_PERIOD_CHECKSUM, entries)).toBe(
      '6bafab54a813844c484805f668e0aa8fa4fadb8d42004761a934546313ac6148',
    );
  });

  it('gives an empty period one too', () => {
    expect(computePeriodChecksum(FIRST_PERIOD_CHECKSUM, [])).toMatch(/^[0-9a-f]{64}$/);
  });

  it.each([
    ['the checksum of an entry', [{ ...first, checksum: 'b'.repeat(64) }, second]],
    ['an entry cancelled outside', [{ ...first, status: EJournalEntryStatus.Cancelled }, second]],
    ['an entry taken out', [second]],
    ['the order', [second, first]],
  ])('changes with %s', (_what, changed) => {
    expect(computePeriodChecksum(FIRST_PERIOD_CHECKSUM, changed)).not.toBe(
      computePeriodChecksum(FIRST_PERIOD_CHECKSUM, entries),
    );
  });

  it('changes with the period before', () => {
    expect(computePeriodChecksum('c'.repeat(64), entries)).not.toBe(
      computePeriodChecksum(FIRST_PERIOD_CHECKSUM, entries),
    );
  });

  it('does not change when an entry is reversed: it stays in the books', () => {
    const reversed = [{ ...first, status: EJournalEntryStatus.Reversed }, second];
    expect(computePeriodChecksum(FIRST_PERIOD_CHECKSUM, reversed)).toBe(
      computePeriodChecksum(FIRST_PERIOD_CHECKSUM, entries),
    );
  });
});

describe('composeMissingNumber', () => {
  it('writes the number as its neighbour is written', () => {
    const neighbour = { entryNumber: 'BT-2027-00031', entryNumberSeq: 31 };
    expect(composeMissingNumber(neighbour, 32)).toBe('BT-2027-00032');
    expect(composeMissingNumber({ entryNumber: '09999/BT', entryNumberSeq: 9999 }, 10_000)).toBe(
      '10000/BT',
    );
  });

  it('answers null for a number it cannot read', () => {
    expect(composeMissingNumber({ entryNumber: 'KHAC', entryNumberSeq: 31 }, 32)).toBeNull();
    expect(composeMissingNumber({ entryNumber: null, entryNumberSeq: 31 }, 32)).toBeNull();
  });
});

describe('placeNumberGaps (QT-31 f)', () => {
  const entries = [
    { entryNumberSeq: 2, entryNumber: 'BT-00002', periodId: 'jan' },
    { entryNumberSeq: 4, entryNumber: 'BT-00004', periodId: 'feb' },
  ];

  it('puts a gap in the period of the entry before it', () => {
    expect(placeNumberGaps([3, 5], entries, 'jan')).toEqual([
      { missingSeq: 3, periodId: 'jan', missingNumber: 'BT-00003' },
      { missingSeq: 5, periodId: 'feb', missingNumber: 'BT-00005' },
    ]);
  });

  it('puts one before the first entry in the period of that entry', () => {
    expect(placeNumberGaps([1], entries, 'dec')).toEqual([
      { missingSeq: 1, periodId: 'jan', missingNumber: 'BT-00001' },
    ]);
  });

  it('falls back on the first period of the year when no entry is left', () => {
    expect(placeNumberGaps([1], [], 'jan')).toEqual([
      { missingSeq: 1, periodId: 'jan', missingNumber: null },
    ]);
  });
});
