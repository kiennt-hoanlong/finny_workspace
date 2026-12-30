import { EJournalEntryStatus, EMergedRowsState } from '@finny/shared';

import { formatVnNumber } from '@mindra-ui';

import type { IEntryImportDetail, IEntryImportMergeTarget } from '@finny/shared';
import type { TFunction } from 'i18next';

type TTranslate = TFunction<'entryImport'>;

/** A question names this many documents or entries, and counts the others. */
const NAMES_SHOWN = 5;

const nameSome = (t: TTranslate, names: readonly string[]): string => {
  const shown = names.slice(0, NAMES_SHOWN).join(', ');
  const left = names.length - NAMES_SHOWN;
  return left > 0
    ? t('action.shared.more', { names: shown, total: formatVnNumber(left, 0) })
    : shown;
};

/** An entry as a link or a question names it: by its number, or as the draft of its document. */
export const nameMergeTarget = (
  t: TTranslate,
  { entryNumber, documentNumber }: IEntryImportMergeTarget,
): string =>
  entryNumber ??
  t('detail.merged.draft', { documentNumber: documentNumber ?? t('detail.entries.noNumber') });

/** 1426-q6: the documents of each other file that go with the entries of this one. */
const composeTakenIn = (
  t: TTranslate,
  { takenIn }: Pick<IEntryImportDetail, 'takenIn'>,
): string[] => {
  const fileNames = [...new Set(takenIn.map(({ fileName }) => fileName))];
  return fileNames.map((fileName) => {
    const documents = takenIn.flatMap((document) =>
      document.fileName === fileName ? (document.documentNumber ?? []) : [],
    );
    return documents.length === 0
      ? t('action.shared.takenInUnnumbered', { fileName })
      : t('action.shared.takenIn', { fileName, documents: nameSome(t, documents) });
  });
};

/**
 * How many entries keep rows of this file when its import goes, as the server counts them: one posted
 * since is told of before anything is done.
 */
export const countKeptIn = ({ merged }: Pick<IEntryImportDetail, 'merged'>): number =>
  new Set(
    merged.flatMap(({ entry, rowsState }) =>
      entry && rowsState === EMergedRowsState.Kept ? [entry.id] : [],
    ),
  ).size;

/** One out of the books already has nothing of the file to keep. */
const isInUse = ({ status }: IEntryImportMergeTarget): boolean =>
  status === EJournalEntryStatus.Draft || status === EJournalEntryStatus.Posted;

/** The rows of this file that stay where they were merged (d11 b). */
const composeKept = (t: TTranslate, { merged }: Pick<IEntryImportDetail, 'merged'>): string[] => {
  const kept = merged.flatMap(({ entry, rowsState }) =>
    entry && rowsState === EMergedRowsState.Kept && isInUse(entry) ? [entry] : [],
  );
  const names = new Map(kept.map((entry) => [entry.id, nameMergeTarget(t, entry)]));
  return names.size === 0
    ? []
    : [t('action.shared.kept', { entries: nameSome(t, [...names.values()]) })];
};

/**
 * What deleting or cancelling an import does to rows it shares with others, for the question to say:
 * those of other files that go too, then those of its own that stay.
 */
export const composeSharedRowSentences = (
  t: TTranslate,
  detail: Pick<IEntryImportDetail, 'takenIn' | 'merged'>,
): string[] => [...composeTakenIn(t, detail), ...composeKept(t, detail)];
