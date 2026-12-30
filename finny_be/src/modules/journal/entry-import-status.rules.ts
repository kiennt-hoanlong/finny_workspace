import { EEntryImportStatus } from '@finny/shared';

/** The entries an import has now, by what became of them. */
export interface IEntryImportCounts {
  /** All of them, those cancelled or reversed since included. */
  entryCount: number;
  draftCount: number;
  /** In the books. */
  postedCount: number;
}

/**
 * "Vòng đời" of UC 4.17, worked out from the entries each time, so that nothing has to follow them:
 * an entry posted or deleted by itself is enough. An entry that has a number was posted, whatever
 * became of it; an import with no entry left is a draft one. Only a cancelled import is marked as
 * such, which one whose entries were all taken away one by one is too (`EntryImportStateService`).
 */
export const findEntryImportStatus = ({
  cancelledAt,
  entryCount,
  draftCount,
}: Omit<IEntryImportCounts, 'postedCount'> & { cancelledAt: Date | null }): EEntryImportStatus => {
  if (cancelledAt !== null) {
    return EEntryImportStatus.Cancelled;
  }
  if (entryCount === draftCount) {
    return EEntryImportStatus.Draft;
  }
  return draftCount > 0 ? EEntryImportStatus.PartlyPosted : EEntryImportStatus.Posted;
};
