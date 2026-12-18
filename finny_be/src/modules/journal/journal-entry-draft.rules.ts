import {
  ACCOUNTING_CURRENCY,
  EDocumentNumberSource,
  EJournalIssueCode,
  EJournalIssueSeverity,
  IJournalEntryInput,
  IJournalIssue,
  TJournalIssueParam,
} from '@finny/shared';
import { Prisma } from '@prisma/client';
import { composeContraAccountText, IContraLine } from './journal-pairs.rules';

const blankToNull = (text: string | null): string | null => (text?.trim() ? text.trim() : null);

/**
 * The general part of an entry as it is saved (Bảng 4.2a): a number the system gives is never
 * typed, a number typed is never "expected", and an entry in dong converts at 1.
 */
export const normalizeEntryHeader = <TInput extends IJournalEntryInput>(input: TInput): TInput => {
  const isSystem = input.documentNumberSource === EDocumentNumberSource.System;
  return {
    ...input,
    documentNumber: isSystem ? null : blankToNull(input.documentNumber),
    expectedDocumentNumber: isSystem ? blankToNull(input.expectedDocumentNumber) : null,
    description: input.description.trim(),
    exchangeRate: input.currencyCode === ACCOUNTING_CURRENCY ? '1' : input.exchangeRate,
  };
};

/**
 * M-06: an entry in a foreign currency is not saved without the rate typed from its voucher. The
 * table refuses a rate of 0 too.
 */
export const findEntryRateIssues = ({
  currencyCode,
  exchangeRate,
}: Pick<IJournalEntryInput, 'currencyCode' | 'exchangeRate'>): IJournalIssue[] =>
  currencyCode !== ACCOUNTING_CURRENCY && new Prisma.Decimal(exchangeRate).lte(0)
    ? [
        {
          code: EJournalIssueCode.ExchangeRateMissing,
          severity: EJournalIssueSeverity.Error,
          field: 'exchangeRate',
        },
      ]
    : [];

export interface IRoundableLine {
  debit: number;
  credit: number;
  foreignAmount: string | null;
  lineExchangeRate: string | null;
}

const isOneSided = ({ debit, credit }: IRoundableLine): boolean =>
  (debit > 0 && credit === 0) || (debit === 0 && credit > 0);

const sumForeign = (lines: readonly IRoundableLine[]): Prisma.Decimal =>
  lines.reduce((total, { foreignAmount }) => total.add(foreignAmount ?? 0), new Prisma.Decimal(0));

const sumDong = (amounts: readonly number[]): number =>
  amounts.reduce((total, amount) => total + amount, 0);

/**
 * QT-03 e: the dong of each line come from its foreign amount, rounded half up, so two sides equal
 * in the currency can miss each other by a dong or two. The odd dong go to the largest line of the
 * smaller side, the first of them on a tie, which then says "Đã cộng phần làm tròn". Only when
 * every line has a foreign amount at one and the same rate (data-design 5.1 step 1): otherwise the
 * sides do not differ by rounding alone, and the entry is refused as unbalanced.
 */
export const applyRounding = <TLine extends IRoundableLine>(
  lines: readonly TLine[],
): (TLine & { roundingAdjusted: boolean })[] => {
  const unchanged = lines.map((line) => ({ ...line, roundingAdjusted: false }));
  const [first] = lines;
  const rate = first?.lineExchangeRate ?? null;
  const isEligible =
    rate !== null &&
    lines.every(
      (line) =>
        isOneSided(line) &&
        line.lineExchangeRate !== null &&
        new Prisma.Decimal(line.lineExchangeRate).equals(rate) &&
        line.foreignAmount !== null &&
        new Prisma.Decimal(line.foreignAmount).gt(0),
    );
  if (!isEligible) return unchanged;
  const debits = lines.filter(({ debit }) => debit > 0);
  const credits = lines.filter(({ credit }) => credit > 0);
  if (!sumForeign(debits).equals(sumForeign(credits))) return unchanged;
  const difference =
    sumDong(debits.map(({ debit }) => debit)) - sumDong(credits.map(({ credit }) => credit));
  if (difference === 0) return unchanged;
  const side: 'debit' | 'credit' = difference > 0 ? 'credit' : 'debit';
  const target = unchanged.reduce<number>(
    (best, line, index) =>
      line[side] > 0 && (best < 0 || line[side] > (unchanged[best]?.[side] ?? 0)) ? index : best,
    -1,
  );
  const odd = Math.abs(difference);
  return unchanged.map((line, index) => {
    if (index !== target) return line;
    return side === 'debit'
      ? { ...line, debit: line.debit + odd, roundingAdjusted: true }
      : { ...line, credit: line.credit + odd, roundingAdjusted: true };
  });
};

/** The contra accounts of every line (QT-16), saved with the line. */
export const composeContraTexts = (lines: readonly IContraLine[]): string[] =>
  lines.map((line) => composeContraAccountText(line, lines));

/** Bảng 4.2b: an entry in dong adds up its debits. */
export const totalOf = (lines: readonly { debit: number }[]): number =>
  sumDong(lines.map(({ debit }) => debit));

/** D-14: what a save of a draft does to its saved lines. */
export interface ILinePlan<TLine> {
  /** Saved lines left out of the list. */
  deletedIds: string[];
  /** Saved lines sent again with their id, changed in place, at their new place. */
  updated: { id: string; lineNo: number; line: TLine }[];
  created: { lineNo: number; line: TLine }[];
  /** Ids sent that are not lines of this entry, or sent twice: the save is refused. */
  unknownIds: string[];
}

/**
 * D-14: a line sent with the id of a saved line is that line, changed in place; a line without an
 * id is new; a saved line left out is deleted. Each line takes its place in the list as `lineNo`.
 */
export const planLineChanges = <TLine extends { id?: string }>(
  savedIds: readonly string[],
  lines: readonly TLine[],
): ILinePlan<TLine> => {
  const saved = new Set(savedIds);
  const seen = new Set<string>();
  const plan: ILinePlan<TLine> = { deletedIds: [], updated: [], created: [], unknownIds: [] };
  lines.forEach((line, index) => {
    const lineNo = index + 1;
    if (line.id === undefined) {
      plan.created.push({ lineNo, line });
      return;
    }
    if (!saved.has(line.id) || seen.has(line.id)) {
      plan.unknownIds.push(line.id);
      return;
    }
    seen.add(line.id);
    plan.updated.push({ id: line.id, lineNo, line });
  });
  plan.deletedIds = savedIds.filter((id) => !seen.has(id));
  return plan;
};

const DOCUMENT_FIELDS: readonly string[] = ['documentTypeId', 'documentNumber', 'documentDate'];

const missingOf = (issue: IJournalIssue): string[] => {
  const missing: TJournalIssueParam | undefined = issue.params?.missing;
  return Array.isArray(missing) ? missing : [];
};

/**
 * `findDocumentIssues` takes a number the system gives as present; the numbering service says
 * when it is not (QT-10 k). The two are one issue on the form: their fields are merged, in the
 * order of the form, and the stricter severity is kept.
 */
export const mergeDocumentInfoIssues = (issues: readonly IJournalIssue[]): IJournalIssue[] => {
  const isInfo = (issue: IJournalIssue): boolean =>
    issue.code === EJournalIssueCode.DocumentInfoMissing;
  const infos = issues.filter(isInfo);
  if (infos.length < 2) return [...issues];
  const missing = new Set(infos.flatMap(missingOf));
  const merged: IJournalIssue = {
    code: EJournalIssueCode.DocumentInfoMissing,
    severity: infos.some(({ severity }) => severity === EJournalIssueSeverity.Error)
      ? EJournalIssueSeverity.Error
      : EJournalIssueSeverity.Warning,
    params: { missing: DOCUMENT_FIELDS.filter((field) => missing.has(field)) },
  };
  return [merged, ...issues.filter((issue) => !isInfo(issue))];
};
