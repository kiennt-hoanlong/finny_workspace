import { IEntryImportChoiceIndex } from './entry-import-account.rules';
import { IEntryImportDocument, IEntryImportEntry } from './entry-import-document.rules';
import {
  composeDuplicatesKey,
  findImportDuplicates,
  IEntryImportMergeContext,
} from './entry-import-duplicate.rules';

/** An entry of the file whose rows go into a draft that is there (2k). */
export interface IMergedImportEntry {
  entry: IEntryImportEntry;
  journalEntryId: string;
}

/** What "Lập bút toán Nháp" makes of the documents of a file. */
export interface IEntryImportPlan {
  /** Each becomes a draft of its own. */
  entries: IEntryImportEntry[];
  merged: IMergedImportEntry[];
  /** Left out: something is wrong with them, or an account of theirs was not chosen (2j). */
  skipped: IEntryImportDocument[];
  /** A draft that was chosen takes the rows no more: somebody acted on it since the check. */
  isStale: boolean;
  /** `IEntryImportReview.duplicatesKey`, as the books are now. */
  duplicatesKey: string;
}

const isTaken = ({ faults, openAsks }: IEntryImportDocument): boolean =>
  faults.length === 0 && openAsks.length === 0;

export const planEntryImport = (
  documents: readonly IEntryImportDocument[],
  context: IEntryImportMergeContext,
  choices: Pick<IEntryImportChoiceIndex, 'mergeOf'>,
): IEntryImportPlan => {
  const all = documents.filter(isTaken).flatMap(({ entries }) => entries);
  const targetOf = new Map(
    findImportDuplicates(all, context, choices).map(({ rowNo, mergedInto }) => [rowNo, mergedInto]),
  );
  const merged = all.flatMap((entry) => {
    const journalEntryId = targetOf.get(entry.rowNo) ?? null;
    return journalEntryId === null ? [] : [{ entry, journalEntryId }];
  });
  const mergedRows = new Set(merged.map(({ entry }) => entry.rowNo));
  const entries = all.filter(({ rowNo }) => !mergedRows.has(rowNo));
  return {
    entries,
    merged,
    skipped: documents.filter((document) => !isTaken(document)),
    isStale: entries.some(({ rowNo }) => choices.mergeOf.has(rowNo)),
    duplicatesKey: composeDuplicatesKey(documents, context.known),
  };
};
