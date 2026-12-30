import { dueDateCreditDaysField, EJournalEntryInputMode } from '@finny/shared';

import { getDueDateOfPartner } from './line-usage';

import type { EAccountDueDateSource, ICodedRef, IPartnerTerms } from '@finny/shared';

import type { TDueDateBasis, TEntryFormValues, TEntrySideFormValues } from '../../form-schemas';

/** A row of "Từng dòng", or a side of a pair. */
type TDueDateRow = Pick<TEntrySideFormValues, 'dueDate' | 'dueDateBasis' | 'partner'>;

export type TDueDateRows = Pick<TEntryFormValues, 'documentDate' | 'lines' | 'pairs'>;

/**
 * Where FIN-02 says the due date of an account comes from, by its id. `undefined` while the chart is
 * not read yet.
 */
export type TDueDateSourceOf = (
  accountId: string | null,
) => EAccountDueDateSource | null | undefined;

/** What the due dates are worked out with, as read so far. */
export interface IDueDateFacts {
  sourceOf: TDueDateSourceOf;
  terms: IPartnerTerms[];
}

interface IGroupedFacts {
  sourceOf: TDueDateSourceOf;
  termsOf: ReadonlyMap<string, IPartnerTerms>;
}

/** What the due date of a row would be worked out of now. */
export const getDueDateBasis = (
  { partner }: Pick<TDueDateRow, 'partner'>,
  account: Pick<ICodedRef, 'id'> | null,
  documentDate: string | null,
): TDueDateBasis => ({
  accountId: account?.id ?? null,
  documentDate,
  partnerId: partner?.id ?? null,
});

const isSameBasis = (one: TDueDateBasis, other: TDueDateBasis): boolean =>
  one.accountId === other.accountId &&
  one.documentDate === other.documentDate &&
  one.partnerId === other.partnerId;

/** Bảng 4.2b row 16: on the accounts of a payment term, not on those whose due date is typed. */
const hasCreditDays = (source: EAccountDueDateSource | null): boolean =>
  dueDateCreditDaysField(source) !== null;

const groupByPartner = ({ sourceOf, terms }: IDueDateFacts): IGroupedFacts => ({
  sourceOf,
  termsOf: new Map(terms.map((term) => [term.partnerId, term])),
});

/** `undefined` while the account, or the days of credit of the partner, are not known. */
const computeDueDate = (
  { accountId, documentDate, partnerId }: TDueDateBasis,
  { sourceOf, termsOf }: IGroupedFacts,
): string | null | undefined => {
  if (partnerId === null) return null;
  const source = sourceOf(accountId);
  if (source === undefined) return undefined;
  if (!hasCreditDays(source)) return null;
  const terms = termsOf.get(partnerId);
  return terms && getDueDateOfPartner(source, documentDate, terms);
};

/**
 * UC 4.2, field 16: the document date plus the days of credit of the partner, worked out again when
 * the document date, the partner or the account changes; a due date typed by hand, or emptied, is
 * kept. A saved one was typed when it is not the one the system would have filled in.
 */
const getDueDate = (
  { dueDate, dueDateBasis: basis }: TDueDateRow,
  current: TDueDateBasis,
  facts: IGroupedFacts,
): string | null => {
  if (basis && isSameBasis(basis, current)) return dueDate;
  const isFilledIn = basis === null || computeDueDate(basis, facts) === dueDate;
  return isFilledIn ? (computeDueDate(current, facts) ?? null) : dueDate;
};

/** The rows with the due dates the system fills in: what the form shows, and what it sends. */
export const fillInDueDates = <TRows extends TDueDateRows>(
  rows: TRows,
  facts: IDueDateFacts,
): TRows => {
  const grouped = groupByPartner(facts);
  const fillIn = <TRow extends TDueDateRow>(row: TRow, account: ICodedRef | null): TRow => {
    const current = getDueDateBasis(row, account, rows.documentDate);
    return { ...row, dueDate: getDueDate(row, current, grouped) };
  };
  return {
    ...rows,
    lines: rows.lines.map((line) => fillIn(line, line.account)),
    pairs: rows.pairs.map((pair) => ({
      ...pair,
      debit: fillIn(pair.debit, pair.debitAccount),
      credit: fillIn(pair.credit, pair.creditAccount),
    })),
  };
};

/** Where a due date is: `index` is the number of the row on the form, from 0. */
interface IDueDateBox {
  index: number;
  row: TDueDateRow;
  account: ICodedRef | null;
}

const listLineBoxes = ({ lines }: Pick<TDueDateRows, 'lines'>): IDueDateBox[] =>
  lines.map((row, index) => ({ index, row, account: row.account }));

const listPairBoxes = ({ pairs }: Pick<TDueDateRows, 'pairs'>): IDueDateBox[] =>
  pairs.flatMap(({ debit, debitAccount, credit, creditAccount }, index) => [
    { index, row: debit, account: debitAccount },
    { index, row: credit, account: creditAccount },
  ]);

/**
 * The partners whose days of credit the due dates wait for, each once, in one order whatever the
 * order of the rows. None for a row whose due date was typed or saved, until the row changes. Until
 * the chart is read, any account may be one of a payment term.
 */
export const listTermPartners = (
  { documentDate, ...rows }: TDueDateRows,
  sourceOf: TDueDateSourceOf,
): string[] => {
  const boxes = [...listLineBoxes(rows), ...listPairBoxes(rows)];
  const partnerIds = boxes.flatMap(({ row, account }) => {
    const current = getDueDateBasis(row, account, documentDate);
    if (row.dueDateBasis && isSameBasis(row.dueDateBasis, current)) return [];
    return [row.dueDateBasis, current].flatMap((basis) => {
      if (!basis?.partnerId) return [];
      const source = sourceOf(basis.accountId);
      return source === undefined || hasCreditDays(source) ? [basis.partnerId] : [];
    });
  });
  return [...new Set(partnerIds)].sort();
};

/** Until the chart is read, whether a line that names a partner has a payment term is not known. */
const isWaitingForChart = (
  { accountId, partnerId }: TDueDateBasis,
  sourceOf: TDueDateSourceOf,
): boolean => partnerId !== null && sourceOf(accountId) === undefined;

/**
 * The rows that would be sent, from 0, whose due date is not known well enough: one that may be of
 * what the row was before, as without the days of credit of then one the system filled in cannot be
 * told from one that was typed; and, until the chart is read, one the system may have to fill in.
 * One that waits for the days of credit alone goes blank, as the note under the table says.
 */
export const listUnsureRows = (
  { documentDate, inputMode, ...rows }: TDueDateRows & Pick<TEntryFormValues, 'inputMode'>,
  facts: IDueDateFacts,
): number[] => {
  const grouped = groupByPartner(facts);
  const isPairMode = inputMode === EJournalEntryInputMode.Pair;
  const boxes = isPairMode ? listPairBoxes(rows) : listLineBoxes(rows);
  const unsure = boxes.filter(({ row, account }) => {
    const { dueDate, dueDateBasis: basis } = row;
    const current = getDueDateBasis(row, account, documentDate);
    if (basis && isSameBasis(basis, current)) return false;
    const before = basis && computeDueDate(basis, grouped);
    if (basis && before === undefined) {
      return dueDate !== null || isWaitingForChart(basis, facts.sourceOf);
    }
    // One typed by hand stays, whatever the row is now.
    return before === dueDate && isWaitingForChart(current, facts.sourceOf);
  });
  return [...new Set(unsure.map(({ index }) => index))];
};

/**
 * What a change makes of a row. A due date changed on its own was typed by hand: the row keeps what
 * it was typed beside. A whole row put in place brings its own.
 */
export const noteTypedDueDate = <TRow extends TDueDateRow>(
  row: TRow,
  patch: Partial<TDueDateRow>,
  basis: TDueDateBasis,
): TRow =>
  patch.dueDate === undefined || patch.dueDateBasis !== undefined
    ? row
    : { ...row, dueDateBasis: basis };
