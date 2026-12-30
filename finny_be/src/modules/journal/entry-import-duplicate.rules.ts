import {
  EEntryImportMergeRefusal,
  IEntryImportDuplicate,
  IEntryImportDuplicateDraft,
  JOURNAL_LINES_MAX,
} from '@finny/shared';
import { IEntryImportChoiceIndex } from './entry-import-account.rules';
import { IEntryImportEntry } from './entry-import-document.rules';
import type { IPostingPeriod } from './ledger-catalog.service';

/**
 * An entry of the company, a draft or a posted one, whose document has a number of the file. One
 * cancelled or reversed has given its number up; a draft is one a pair may be added to.
 */
export interface IEntryImportKnownEntry {
  id: string;
  /** `null`: a draft. */
  entryNumber: string | null;
  voucherTypeId: string;
  documentDate: string;
  postingDate: string;
  currencyCode: string;
  lineCount: number;
  /** `null` when the caller may not see it. */
  totalAmount: number | null;
  /** Of the import that made it. */
  importFileName: string | null;
}

/** Those of a company, by their document number. */
export type TEntryImportKnownEntries = ReadonlyMap<string, readonly IEntryImportKnownEntry[]>;

const yearOf = (day: string): string => day.slice(0, 4);

/** Of the file, not of the draft it makes: one in a currency not in use has none yet. */
const fileCurrencyOf = ({ rows, currencyCode }: IEntryImportEntry): string =>
  rows[0]?.row.currencyCode ?? currencyCode;

/** Why a draft does not take the rows of an entry, the first reason that holds. */
const findRefusal = (
  entry: IEntryImportEntry,
  draft: IEntryImportKnownEntry,
  periods: readonly IPostingPeriod[],
): EEntryImportMergeRefusal | null => {
  const isPeriodOpen = periods.some(
    ({ startDate, endDate, isOpen }) =>
      isOpen && startDate <= draft.postingDate && draft.postingDate <= endDate,
  );
  if (!isPeriodOpen) {
    return EEntryImportMergeRefusal.PeriodLocked;
  }
  if (draft.currencyCode !== fileCurrencyOf(entry)) {
    return EEntryImportMergeRefusal.OtherCurrency;
  }
  return draft.lineCount + 2 * entry.rows.length > JOURNAL_LINES_MAX
    ? EEntryImportMergeRefusal.TooManyLines
    : null;
};

/**
 * 2k: the entries that have the number of `entry` already, of the same type and in the same year of
 * the document date. `null` when there is none, and for an entry that lacks its number or its type.
 */
export const findImportDuplicate = (
  entry: IEntryImportEntry,
  known: TEntryImportKnownEntries,
  periods: readonly IPostingPeriod[],
  { mergeOf }: Pick<IEntryImportChoiceIndex, 'mergeOf'>,
): IEntryImportDuplicate | null => {
  const { rowNo, documentNumber, voucherType, documentDate } = entry;
  if (documentNumber === null || voucherType === null) {
    return null;
  }
  const same = known
    .get(documentNumber)
    ?.filter(
      (other) =>
        other.voucherTypeId === voucherType.id &&
        yearOf(other.documentDate) === yearOf(documentDate),
    );
  if (same === undefined || same.length === 0) {
    return null;
  }
  const drafts = same
    .filter(({ entryNumber }) => entryNumber === null)
    .map((draft): IEntryImportDuplicateDraft => ({
      id: draft.id,
      importFileName: draft.importFileName,
      documentDate: draft.documentDate,
      postingDate: draft.postingDate,
      totalAmount: draft.totalAmount,
      refusal: findRefusal(entry, draft, periods),
    }));
  const chosen = mergeOf.get(rowNo);
  return {
    rowNo,
    documentNumber,
    voucherTypeName: voucherType.name,
    year: Number(yearOf(documentDate)),
    postedEntryNumbers: same.flatMap(({ entryNumber }) => entryNumber ?? []).sort(),
    drafts,
    mergedInto: drafts.find(({ id, refusal }) => id === chosen && refusal === null)?.id ?? null,
  };
};
