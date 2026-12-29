import { IMisaEntryRead } from '@finny/shared';
import { TMisaStandingRow } from './misa-version-content';
import { compareRead, originalChangesOf } from './misa-version.rules';

/** An entry of the list "Chốt version MISA", as it is now and as the list had it. */
export interface IMisaClosable {
  row: TMisaStandingRow;
  entryNumber: string;
  read: IMisaEntryRead;
  isLeftOpen: boolean;
  /** Who closed it, and when; `null` while it is open. */
  closing: { byId: string; at: Date } | null;
}

/**
 * FIN-01 mục 6 dòng 7: `actorId` closed exactly this list already and sends it again, as when the
 * first answer was lost on its way. Nothing is closed twice: they are told of the first closing.
 */
export const isClosingRepeated = (entries: readonly IMisaClosable[], actorId: string): boolean =>
  entries.every(({ row, read, closing, isLeftOpen }) => {
    const { isOriginalSame, isVersionSame } = compareRead(row, row.misaVersion, read);
    const isAsAsked = isLeftOpen
      ? closing === null && row.misaVersion?.isLeftOpen === true
      : closing?.byId === actorId;
    return isOriginalSame && isVersionSame && isAsAsked;
  });

/**
 * UC 4.19, 4a: whether an open entry that was not on the list was edited, or its original changed.
 * It was closed, or of another period, when the list was read: the person closing has not seen it.
 * One that was only posted since has not changed: it waits for the next closing.
 */
export const isChangedUnlisted = (row: TMisaStandingRow): boolean =>
  originalChangesOf(row) > 0 || (row.misaVersion?.version ?? 0) > 0;
