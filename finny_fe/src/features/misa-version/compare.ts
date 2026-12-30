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

const getAmountsKey = ({ account, debit, credit }: IJournalEntryLine): string =>
  JSON.stringify([account.id, debit, credit]);

const getSideKey = ({ account, debit }: IJournalEntryLine): string =>
  JSON.stringify([account.id, debit > 0]);

interface IPairedLines {
  /** A line of the original, and the one that stands for it in the MISA version. */
  pairs: [IJournalEntryLine, IJournalEntryLine][];
  /** The lines of either version that stand for none of the other. */
  original: IJournalEntryLine[];
  misa: IJournalEntryLine[];
}

/** Takes the lines of the two versions with the same key two by two, in their order. */
const pairLines = (
  original: readonly IJournalEntryLine[],
  misa: readonly IJournalEntryLine[],
  getKey: (line: IJournalEntryLine) => string,
): IPairedLines => {
  const waiting = new Map<string, IJournalEntryLine[]>();
  misa.forEach((line) => {
    const key = getKey(line);
    waiting.set(key, [...(waiting.get(key) ?? []), line]);
  });
  const pairs = original.flatMap((line): IPairedLines['pairs'] => {
    const other = waiting.get(getKey(line))?.shift();
    return other ? [[line, other]] : [];
  });
  const paired = new Set(pairs.flat());
  const isAlone = (line: IJournalEntryLine): boolean => !paired.has(line);
  return { pairs, original: original.filter(isAlone), misa: misa.filter(isAlone) };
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
  /** The details the marked lines differ in, and the employee where pay is hidden. */
  details: TComparedDetail[];
}

/**
 * What differs between the lines of the two versions of an entry (UC 4.20 bước 2). A line is the
 * same as one of the other version that says the same, wherever it stands: a line added in the
 * middle marks no other.
 *
 * Of the lines left, those with the same account and amounts are held against each other, then
 * those of the same account on the same side: two lines that exchanged their partners differ in the
 * partner, though the two versions name the same ones. The rest are compared by what they name.
 */
export const compareEntryLines = (
  original: readonly IJournalEntryLine[],
  misa: readonly IJournalEntryLine[],
): ILineDifferences => {
  const marked = pairLines(original, misa, getContentKey);
  const byAmounts = pairLines(marked.original, marked.misa, getAmountsKey);
  const bySide = pairLines(byAmounts.original, byAmounts.misa, getSideKey);
  const pairs = [...byAmounts.pairs, ...bySide.pairs];
  const isDifferent = (detail: TComparedDetail): boolean =>
    pairs.some(([line, other]) => getDetailKey(line, detail) !== getDetailKey(other, detail)) ||
    listValues(bySide.original, detail) !== listValues(bySide.misa, detail);
  // A line for all the pay of an entry is told as such, in the place of the employee.
  const isPayHidden = [...original, ...misa].some(({ payrollMasked }) => payrollMasked);
  return {
    markedIds: new Set([...marked.original, ...marked.misa].map(({ id }) => id)),
    details: COMPARED_DETAILS.filter(
      (detail) => isDifferent(detail) || (detail === 'employee' && isPayHidden),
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
