import { createHash } from 'node:crypto';
import {
  EEntryImportMergeRefusal,
  IEntryImportDuplicate,
  IEntryImportDuplicateDraft,
  JOURNAL_LINES_MAX,
} from '@finny/shared';
import { IEntryImportChoiceIndex } from './entry-import-account.rules';
import { IEntryImportDocument, IEntryImportEntry } from './entry-import-document.rules';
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

/** What a draft is asked with, besides the rows. */
export interface IEntryImportMergeContext {
  known: TEntryImportKnownEntries;
  periods: readonly IPostingPeriod[];
  /** Whether the caller may edit an entry that is there ("Sửa"). */
  canEdit: boolean;
}

/**
 * Why a draft does not take the rows of an entry, the first reason that holds. `lineCount`: of the
 * draft, with the rows of the same file that go into it before these.
 */
const findRefusal = (
  entry: IEntryImportEntry,
  draft: IEntryImportKnownEntry,
  lineCount: number,
  { periods, canEdit }: IEntryImportMergeContext,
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
  if (lineCount + 2 * entry.rows.length > JOURNAL_LINES_MAX) {
    return EEntryImportMergeRefusal.TooManyLines;
  }
  return canEdit ? null : EEntryImportMergeRefusal.EditNotAllowed;
};

/** 2k: of the same type and in the same year of the document date. */
const findSameNumber = (
  { documentNumber, voucherType, documentDate }: IEntryImportEntry,
  known: TEntryImportKnownEntries,
): readonly IEntryImportKnownEntry[] =>
  (known.get(documentNumber ?? '') ?? []).filter(
    (other) =>
      other.voucherTypeId === voucherType?.id &&
      yearOf(other.documentDate) === yearOf(documentDate),
  );

/**
 * 2k: the entries of a file whose number the books have already, with the drafts that can take their
 * rows. An entry that lacks its number or its type is like no other. The rows of several entries may
 * go into one draft: each finds the draft as the ones before it leave it.
 */
export const findImportDuplicates = (
  entries: readonly IEntryImportEntry[],
  context: IEntryImportMergeContext,
  { mergeOf }: Pick<IEntryImportChoiceIndex, 'mergeOf'>,
): IEntryImportDuplicate[] => {
  const addedTo = new Map<string, number>();
  return entries.flatMap((entry) => {
    const { rowNo, documentNumber, voucherType, documentDate, postingDate } = entry;
    const same = findSameNumber(entry, context.known);
    if (documentNumber === null || voucherType === null || same.length === 0) {
      return [];
    }
    const drafts = same
      .filter(({ entryNumber }) => entryNumber === null)
      .map((draft): IEntryImportDuplicateDraft => ({
        id: draft.id,
        importFileName: draft.importFileName,
        documentDate: draft.documentDate,
        postingDate: draft.postingDate,
        totalAmount: draft.totalAmount,
        refusal: findRefusal(entry, draft, draft.lineCount + (addedTo.get(draft.id) ?? 0), context),
      }));
    const chosen = mergeOf.get(rowNo);
    const mergedInto =
      drafts.find(({ id, refusal }) => id === chosen && refusal === null)?.id ?? null;
    if (mergedInto !== null) {
      addedTo.set(mergedInto, (addedTo.get(mergedInto) ?? 0) + 2 * entry.rows.length);
    }
    return [
      {
        rowNo,
        documentNumber,
        voucherTypeName: voucherType.name,
        year: Number(yearOf(documentDate)),
        documentDate,
        postingDate,
        postedEntryNumbers: same.flatMap(({ entryNumber }) => entryNumber ?? []).sort(),
        drafts,
        mergedInto,
      },
    ];
  });
};

/**
 * Tells the entries the numbers of a file are of at one time from those of another: "Lập bút toán
 * Nháp" makes nothing when the page did not tell all of them. One posted since is the same entry. A
 * document whose account is still asked for counts too: the page tells of its number.
 */
export const composeDuplicatesKey = (
  documents: readonly Pick<IEntryImportDocument, 'entries'>[],
  known: TEntryImportKnownEntries,
): string => {
  const ids = documents
    .flatMap(({ entries }) => entries)
    .flatMap((entry) => findSameNumber(entry, known).map(({ id }) => id));
  return createHash('sha256')
    .update([...new Set(ids)].sort().join())
    .digest('hex');
};
