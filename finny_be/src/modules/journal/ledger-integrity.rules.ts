import { createHash } from 'node:crypto';
import { EJournalEntryStatus } from '@finny/shared';

/** The version of the form `computePeriodChecksum` makes, as `CHECKSUM_VERSION` is of an entry. */
const PERIOD_CHECKSUM_VERSION = 1;

/** What the first period of a company follows (data-design section 8). */
export const FIRST_PERIOD_CHECKSUM = '0'.repeat(64);

/** What a numbered entry gives to the checksum of its period. */
export interface IPeriodChecksumEntry {
  entryNumber: string | null;
  status: string;
  checksum: string | null;
}

/**
 * "Mã kiểm tra sổ" of a period (QT-31 b, FIN-02 QT-22): SHA-256, in hex, of a JSON array of the
 * checksum of the period before (`FIRST_PERIOD_CHECKSUM` for the first one) and of the numbered
 * entries of the period, in the order of `entryNumberSeq`. A posted or reversed entry gives its
 * number and the checksum kept with it; a cancelled one its number and the mark that it is, so that
 * an entry cancelled outside the procedure changes the checksum too. An empty period has one.
 */
export const computePeriodChecksum = (
  previousChecksum: string,
  entries: readonly IPeriodChecksumEntry[],
): string => {
  const form = [
    PERIOD_CHECKSUM_VERSION,
    previousChecksum,
    entries.map(({ entryNumber, status, checksum }) => [
      entryNumber,
      status === EJournalEntryStatus.Cancelled ? null : checksum,
      status === EJournalEntryStatus.Cancelled,
    ]),
  ];
  return createHash('sha256').update(JSON.stringify(form), 'utf8').digest('hex');
};

/** A numbered entry of a fiscal year, next to a gap. */
export interface INumberedEntry {
  entryNumberSeq: number;
  entryNumber: string | null;
  periodId: string;
}

export interface INumberGap {
  missingSeq: number;
  /** QT-31 f: the period of the entry with the number just before the gap. */
  periodId: string | null;
  /** The number lost, written as its neighbour's is; `null` when that cannot be told. */
  missingNumber: string | null;
}

/** `BT-2027-00031`, 31 and 32: `BT-2027-00032`. The digits of the sequence are the last to match. */
export const composeMissingNumber = (
  { entryNumber, entryNumberSeq }: Pick<INumberedEntry, 'entryNumber' | 'entryNumberSeq'>,
  missingSeq: number,
): string | null => {
  const runs = [...(entryNumber ?? '').matchAll(/\d+/g)];
  const place = runs.findLast(([digits]) => Number(digits) === entryNumberSeq);
  if (entryNumber === null || place === undefined) {
    return null;
  }
  const [digits] = place;
  return (
    entryNumber.slice(0, place.index) +
    String(missingSeq).padStart(digits.length, '0') +
    entryNumber.slice(place.index + digits.length)
  );
};

/**
 * Where each missing number belongs, `entries` being those of the fiscal year in the order of their
 * numbers. A gap before the first entry belongs to the period of that one; a year without a single
 * entry left has only `fallbackPeriodId`, its first period.
 */
export const placeNumberGaps = (
  missingSeqs: readonly number[],
  entries: readonly INumberedEntry[],
  fallbackPeriodId: string | null,
): INumberGap[] =>
  missingSeqs.map((missingSeq) => {
    const before = entries.findLast(({ entryNumberSeq }) => entryNumberSeq < missingSeq);
    const neighbour = before ?? entries[0];
    return {
      missingSeq,
      periodId: neighbour?.periodId ?? fallbackPeriodId,
      missingNumber: neighbour === undefined ? null : composeMissingNumber(neighbour, missingSeq),
    };
  });
