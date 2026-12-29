import { getDueDateOfPartner, PAYABLE_PREFIX, RECEIVABLE_PREFIX } from './line-usage';

import type { ICodedRef, IPartnerTerms } from '@finny/shared';

import type { TDueDateBasis, TEntryFormValues, TEntrySideFormValues } from '../../form-schemas';

/** A row of "Từng dòng", or a side of a pair. */
type TDueDateRow = Pick<TEntrySideFormValues, 'dueDate' | 'dueDateBasis' | 'partner'>;

type TDueDateRows = Pick<TEntryFormValues, 'documentDate' | 'lines' | 'pairs'>;

type TTermsByPartner = ReadonlyMap<string, IPartnerTerms>;

/** What the due date of a row would be worked out of now. */
export const getDueDateBasis = (
  { partner }: Pick<TDueDateRow, 'partner'>,
  account: Pick<ICodedRef, 'code'> | null,
  documentDate: string | null,
): TDueDateBasis => ({
  accountCode: account?.code ?? '',
  documentDate,
  partnerId: partner?.id ?? null,
});

const isSameBasis = (one: TDueDateBasis, other: TDueDateBasis): boolean =>
  one.accountCode === other.accountCode &&
  one.documentDate === other.documentDate &&
  one.partnerId === other.partnerId;

const hasCreditDays = (accountCode: string): boolean =>
  accountCode.startsWith(RECEIVABLE_PREFIX) || accountCode.startsWith(PAYABLE_PREFIX);

/** `undefined` while the days of credit of the partner are not known. */
const computeDueDate = (
  { accountCode, documentDate, partnerId }: TDueDateBasis,
  termsOf: TTermsByPartner,
): string | null | undefined => {
  if (partnerId === null || !hasCreditDays(accountCode)) return null;
  const terms = termsOf.get(partnerId);
  return terms && getDueDateOfPartner(accountCode, documentDate, terms);
};

/**
 * UC 4.2, field 16: the document date plus the days of credit of the partner, worked out again when
 * the document date, the partner or the account changes; a due date typed by hand, or emptied, is
 * kept. A saved one was typed when it is not the one the system would have filled in.
 */
const getDueDate = (
  { dueDate, dueDateBasis: basis }: TDueDateRow,
  current: TDueDateBasis,
  termsOf: TTermsByPartner,
): string | null => {
  if (basis && isSameBasis(basis, current)) return dueDate;
  const isFilledIn = basis === null || computeDueDate(basis, termsOf) === dueDate;
  return isFilledIn ? (computeDueDate(current, termsOf) ?? null) : dueDate;
};

/** The rows with the due dates the system fills in: what the form shows, and what it sends. */
export const fillInDueDates = <TRows extends TDueDateRows>(
  rows: TRows,
  terms: IPartnerTerms[],
): TRows => {
  const termsOf = new Map(terms.map((term) => [term.partnerId, term]));
  const fillIn = <TRow extends TDueDateRow>(row: TRow, account: ICodedRef | null): TRow => {
    const current = getDueDateBasis(row, account, rows.documentDate);
    return { ...row, dueDate: getDueDate(row, current, termsOf) };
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

/**
 * The partners whose days of credit the due dates wait for, each once, in one order whatever the
 * order of the rows. None for a row whose due date was typed or saved, until the row changes.
 */
export const listTermPartners = ({ documentDate, lines, pairs }: TDueDateRows): string[] => {
  const sides = [
    ...lines.map((line) => ({ row: line, account: line.account })),
    ...pairs.flatMap(({ debit, debitAccount, credit, creditAccount }) => [
      { row: debit, account: debitAccount },
      { row: credit, account: creditAccount },
    ]),
  ];
  const partnerIds = sides.flatMap(({ row, account }) => {
    const current = getDueDateBasis(row, account, documentDate);
    if (row.dueDateBasis && isSameBasis(row.dueDateBasis, current)) return [];
    return [row.dueDateBasis, current].flatMap((basis) =>
      basis?.partnerId && hasCreditDays(basis.accountCode) ? [basis.partnerId] : [],
    );
  });
  return [...new Set(partnerIds)].sort();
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
