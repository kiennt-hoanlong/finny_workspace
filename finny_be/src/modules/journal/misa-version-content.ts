import { isDeepStrictEqual } from 'node:util';
import { EJournalEntryInputMode } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { isSameContent } from './journal-entry-checksum.rules';
import { DETAIL_SELECT, TDetailRow } from './journal-entry-read.service';
import {
  composeEntrySnapshot,
  SAVED_ENTRY_SELECT,
  SAVED_LINE_SELECT,
  toEntryInput,
} from './journal-entry-saved';
import { ENTRY_VIEW_SELECT, LINE_VIEW_SELECT, USER_REF } from './journal-entry.view';
import { putPairsInOrder } from './misa-version-edit.rules';

/** What the marks of an entry come from (`readMisaMarks`), and what a write checks. */
const MARKS_SELECT = {
  originalChanges: true,
  isClosed: true,
  isLeftOpen: true,
  isEdited: true,
  version: true,
} satisfies Prisma.MisaVersionEntrySelect;

/** What tells where an entry stands in the MISA version, and whether a page is behind. */
export const MISA_STANDING_SELECT = {
  id: true,
  companyId: true,
  status: true,
  revisionCount: true,
  needsMisaReexport: true,
  updatedAt: true,
  misaVersion: { select: MARKS_SELECT },
} satisfies Prisma.JournalEntrySelect;

export type TMisaStandingRow = Prisma.JournalEntryGetPayload<{
  select: typeof MISA_STANDING_SELECT;
}>;

/** What stands for the header of the original once the entry is edited. */
export const MISA_HEADER_SELECT = {
  editedBy: USER_REF,
  editedAt: true,
  postingDate: true,
  periodId: true,
  period: DETAIL_SELECT.period,
  documentDate: true,
  documentTypeId: true,
  documentType: ENTRY_VIEW_SELECT.documentType,
  documentNumber: true,
  description: true,
  currencyCode: true,
  inputMode: true,
  totalAmount: true,
} satisfies Prisma.MisaVersionEntrySelect;

const FILES = {
  orderBy: [{ attachedAt: 'asc' }, { id: 'asc' }],
  select: {
    id: true,
    storedFileId: true,
    storedFile: { select: { fileName: true, sizeBytes: true } },
    purpose: true,
    fileCategory: true,
    note: true,
    attachedBy: USER_REF,
    attachedAt: true,
  },
} satisfies Prisma.MisaVersionEntry$attachmentsArgs;

/** An entry as the page of the MISA version reads it. */
export const MISA_DETAIL_SELECT = {
  ...DETAIL_SELECT,
  misaVersion: {
    select: {
      ...MARKS_SELECT,
      ...MISA_HEADER_SELECT,
      lines: { orderBy: { lineNo: 'asc' }, select: LINE_VIEW_SELECT },
      attachments: FILES,
    },
  },
} satisfies Prisma.JournalEntrySelect;

export type TMisaDetailRow = Prisma.JournalEntryGetPayload<{ select: typeof MISA_DETAIL_SELECT }>;

const SAVED_LINES = {
  orderBy: { lineNo: 'asc' },
  select: { ...SAVED_LINE_SELECT, employeeNameLogSeq: true },
} satisfies Prisma.MisaVersionEntry$linesArgs;

/** An entry as a write to the MISA version reads it, once its row is locked. */
export const MISA_SAVED_SELECT = {
  ...SAVED_ENTRY_SELECT,
  lines: SAVED_LINES,
  needsMisaReexport: true,
  updatedAt: true,
  period: DETAIL_SELECT.period,
  attachments: ENTRY_VIEW_SELECT.attachments,
  misaVersion: {
    select: {
      ...MARKS_SELECT,
      ...MISA_HEADER_SELECT,
      lines: SAVED_LINES,
      attachments: FILES,
    },
  },
} satisfies Prisma.JournalEntrySelect;

export type TMisaSavedRow = Prisma.JournalEntryGetPayload<{ select: typeof MISA_SAVED_SELECT }>;

/** An entry held for a write to the MISA version, and who writes. */
export interface IMisaTarget {
  row: TMisaSavedRow;
  actor: { companyId: string; actorId: string; at: Date };
}

/** Whatever changes the content takes the entry out of those closed, until the next closing. */
export const REOPENED = { isClosed: false, closedById: null, closedAt: null } as const;

type THeaderRow = Prisma.MisaVersionEntryGetPayload<{ select: typeof MISA_HEADER_SELECT }>;

/** The header of an edited entry, whose parts are all there (CHECK of the table). */
export const readMisaHeader = (row: THeaderRow) => {
  const { editedBy, editedAt, postingDate, periodId, period, documentDate } = row;
  const { documentTypeId, documentType, documentNumber, description } = row;
  const { currencyCode, inputMode, totalAmount } = row;
  if (
    editedBy === null ||
    editedAt === null ||
    postingDate === null ||
    periodId === null ||
    period === null ||
    documentDate === null ||
    documentTypeId === null ||
    documentType === null ||
    documentNumber === null ||
    description === null ||
    currencyCode === null ||
    inputMode === null ||
    totalAmount === null
  ) {
    throw new Error('An entry edited in the MISA version is missing a part of its header');
  }
  return {
    editedBy,
    editedAt,
    postingDate,
    periodId,
    period,
    documentDate,
    documentTypeId,
    documentType,
    documentNumber,
    description,
    currencyCode,
    inputMode,
    totalAmount,
  };
};

/**
 * The entry with the content it has in the MISA version, to be shown as any entry is. How its cash
 * is told is a matter of the original books alone: no cash line.
 */
export const toMisaDetailRow = ({ misaVersion, ...original }: TMisaDetailRow): TDetailRow => {
  const row = { ...original, cashFlowLines: [] };
  if (misaVersion?.isEdited !== true) {
    return row;
  }
  const { editedBy, editedAt, ...header } = readMisaHeader(misaVersion);
  return {
    ...row,
    ...header,
    updatedBy: editedBy,
    updatedAt: editedAt,
    lines: misaVersion.lines,
    // A file is replaced here, never described anew: it has no version of its own.
    attachments: misaVersion.attachments.map((file) => ({ ...file, version: 0 })),
  };
};

/** The same for a write: what the entry holds in the MISA version before or after it. */
export const toMisaSavedEntry = ({ misaVersion, ...original }: TMisaSavedRow) => {
  if (misaVersion?.isEdited !== true) {
    return original;
  }
  const { lines, attachments } = misaVersion;
  return { ...original, ...readMisaHeader(misaVersion), lines, attachments };
};

export type TMisaSavedEntry = ReturnType<typeof toMisaSavedEntry>;

/** What an edit says of the files, in no order: they have none of their own. */
export const toMisaFiles = ({ attachments }: Pick<TMisaSavedEntry, 'attachments'>) =>
  attachments
    .map(({ storedFileId, purpose, fileCategory, note }) => ({
      storedFileId,
      purpose,
      fileCategory,
      note,
    }))
    .sort((a, b) => a.storedFileId.localeCompare(b.storedFileId));

const inFormOrder = (entry: TMisaSavedEntry): TMisaSavedEntry =>
  entry.inputMode === EJournalEntryInputMode.Pair
    ? { ...entry, lines: putPairsInOrder(entry.lines) }
    : entry;

/** Whether an entry says the same after a write as before it (UC 4.5, 3b). */
export const isSameMisaContent = (before: TMisaSavedEntry, after: TMisaSavedEntry): boolean =>
  isSameContent(inFormOrder(before), inFormOrder(after)) &&
  isDeepStrictEqual(toMisaFiles(before), toMisaFiles(after));

/** What the audit log keeps of the content (FIN-21 QT-02). */
export const composeMisaSnapshot = (entry: TMisaSavedEntry): Record<string, unknown> => ({
  ...composeEntrySnapshot(toEntryInput(entry), entry.totalAmount.toNumber()),
  attachments: toMisaFiles(entry),
});
