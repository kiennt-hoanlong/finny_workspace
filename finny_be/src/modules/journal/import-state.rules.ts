/** The entries an import still has, by what became of them. One deleted is counted nowhere. */
export interface IImportEntryCounts {
  drafts: number;
  /** In the books. */
  posted: number;
  reversed: number;
  cancelled: number;
}

/**
 * Whether the entries of an import were all taken away one by one ("Vòng đời" of UC 4.16 and 4.17,
 * 1307-q2): the import is then cancelled as by "Hủy lần nhập", with the last of them.
 *
 * One reversed comes back to the books when its reversal is cancelled, so it keeps the import as it
 * is. An import that never had an entry in the books stays a draft, with none left too.
 */
export const isImportUndone = ({
  drafts,
  posted,
  reversed,
  cancelled,
}: IImportEntryCounts): boolean => cancelled > 0 && drafts + posted + reversed === 0;
