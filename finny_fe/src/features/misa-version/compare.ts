import type { IJournalEntry, IJournalEntryLine } from '@finny/shared';

/**
 * What a line says besides its account, its amounts and its contra accounts, in the order of the
 * columns. The two tables show one of them only where the versions differ in it.
 */
export const COMPARED_DETAILS = [
  'partner',
  'department',
  'expenseItem',
  'employee',
  'project',
  'projectItem',
  'fundSource',
  'dueDate',
  'foreignAmount',
  'rateType',
  'lineExchangeRate',
  'description',
] as const;

export type TComparedDetail = (typeof COMPARED_DETAILS)[number];

/** The value of a line that tells it from another: a row of a catalogue counts by its id. */
const getDetailKey = (line: IJournalEntryLine, detail: TComparedDetail): string | null => {
  const value = line[detail];
  return typeof value === 'object' && value !== null ? value.id : value;
};

/** Everything a line says. Its place and its id are not part of it: an edit gives new ones. */
const getContentKey = (line: IJournalEntryLine): string =>
  JSON.stringify([
    line.account.id,
    line.debit,
    line.credit,
    line.contraAccountText,
    ...COMPARED_DETAILS.map((detail) => getDetailKey(line, detail)),
  ]);

/** The lines of `lines` that `others` do not have, one of theirs standing for one line at most. */
const findUnmatched = (
  lines: readonly IJournalEntryLine[],
  others: readonly IJournalEntryLine[],
): IJournalEntryLine[] => {
  const left = new Map<string, number>();
  others.forEach((line) => {
    const key = getContentKey(line);
    left.set(key, (left.get(key) ?? 0) + 1);
  });
  return lines.filter((line) => {
    const key = getContentKey(line);
    const count = left.get(key) ?? 0;
    if (count > 0) left.set(key, count - 1);
    return count === 0;
  });
};

const listValues = (lines: readonly IJournalEntryLine[], detail: TComparedDetail): string =>
  JSON.stringify(
    lines
      .map((line) => getDetailKey(line, detail))
      .filter((value) => value !== null)
      .sort(),
  );

export interface ILineDifferences {
  /** The ids of the lines to mark, of either version. */
  markedIds: ReadonlySet<string>;
  /** The details the marked lines differ in. */
  details: TComparedDetail[];
}

/**
 * What differs between the lines of the two versions of an entry (UC 4.20 bước 2). A line is the
 * same as one of the other version that says the same, wherever it stands: a line added in the
 * middle marks no other.
 */
export const compareEntryLines = (
  original: readonly IJournalEntryLine[],
  misa: readonly IJournalEntryLine[],
): ILineDifferences => {
  const ofOriginal = findUnmatched(original, misa);
  const ofMisa = findUnmatched(misa, original);
  return {
    markedIds: new Set([...ofOriginal, ...ofMisa].map(({ id }) => id)),
    details: COMPARED_DETAILS.filter(
      (detail) => listValues(ofOriginal, detail) !== listValues(ofMisa, detail),
    ),
  };
};

/** What "Thông tin chung" says of an entry that an edit may change. */
export const COMPARED_FIELDS = [
  'postingDate',
  'documentDate',
  'documentType',
  'documentNumber',
  'description',
  'currency',
  'attachments',
] as const;

export type TComparedField = (typeof COMPARED_FIELDS)[number];

const getFieldKeys = (entry: IJournalEntry): Record<TComparedField, string | null> => ({
  postingDate: entry.postingDate,
  documentDate: entry.documentDate,
  documentType: entry.documentType?.id ?? null,
  documentNumber: entry.documentNumber,
  description: entry.description,
  currency: entry.currencyCode,
  attachments: JSON.stringify(entry.attachments.map(({ storedFileId }) => storedFileId).sort()),
});

/** The fields the two versions of an entry differ in. */
export const compareEntryFields = (
  original: IJournalEntry,
  misa: IJournalEntry,
): TComparedField[] => {
  const ofOriginal = getFieldKeys(original);
  const ofMisa = getFieldKeys(misa);
  return COMPARED_FIELDS.filter((field) => ofOriginal[field] !== ofMisa[field]);
};
