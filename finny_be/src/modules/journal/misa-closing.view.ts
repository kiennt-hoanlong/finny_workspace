import { IMisaOpenEntry } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { fromDateColumn } from '../../database/date-column';
import { MISA_STANDING_SELECT } from './misa-version-content';
import { composeMisaStanding, originalChangesOf, readMisaMarks } from './misa-version.rules';

/** What the list tells of an entry besides where it stands: of the original, or of its edit. */
const CONTENT_SELECT = { postingDate: true, description: true, totalAmount: true } as const;

/** An entry as the list "Chốt version MISA" shows it, and as the closing checks it. */
export const MISA_CLOSING_SELECT = {
  ...MISA_STANDING_SELECT,
  ...CONTENT_SELECT,
  entryNumber: true,
  misaVersion: {
    select: {
      ...MISA_STANDING_SELECT.misaVersion.select,
      ...CONTENT_SELECT,
      closedById: true,
      closedAt: true,
    },
  },
} satisfies Prisma.JournalEntrySelect;

export type TMisaClosingRow = Prisma.JournalEntryGetPayload<{ select: typeof MISA_CLOSING_SELECT }>;

/**
 * On the books an entry has its number; an edited one has its own content, a closed one who closed it
 * and when (CHECK of the tables).
 */
const requirePart = <T>(value: T | null): T => {
  if (value === null) {
    throw new Error('An entry of the MISA version is missing a part it always has');
  }
  return value;
};

/** The number of the entry, and the day it has in the MISA version. */
export const readMisaEntryDay = ({
  entryNumber,
  postingDate,
  misaVersion,
}: TMisaClosingRow): { entryNumber: string; postingDate: string } => ({
  entryNumber: requirePart(entryNumber),
  postingDate: fromDateColumn(
    misaVersion?.isEdited === true ? requirePart(misaVersion.postingDate) : postingDate,
  ),
});

/** Who closed the entry, and when. One closed before its original changed is open again. */
export const readMisaClosing = (row: TMisaClosingRow): { byId: string; at: Date } | null => {
  const { misaVersion } = row;
  if (misaVersion === null || !readMisaMarks(row, misaVersion).isClosed) {
    return null;
  }
  return { byId: requirePart(misaVersion.closedById), at: requirePart(misaVersion.closedAt) };
};

export const toMisaOpenEntry = (row: TMisaClosingRow): IMisaOpenEntry => {
  const { misaVersion } = row;
  const content = misaVersion?.isEdited === true ? misaVersion : row;
  return {
    id: row.id,
    ...readMisaEntryDay(row),
    version: misaVersion?.version ?? 0,
    originalChanges: originalChangesOf(row),
    description: requirePart(content.description),
    totalAmount: requirePart(content.totalAmount).toNumber(),
    standing: composeMisaStanding(readMisaMarks(row, misaVersion)),
  };
};
