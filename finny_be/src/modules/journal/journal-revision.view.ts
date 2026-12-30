import {
  ECashFlowClassification,
  ECashFlowDirection,
  ECashFlowIndicatorSource,
  EExchangeRateType,
  EJournalAttachmentPurpose,
  IJournalEntry,
  TJournalRevisionSnapshot,
} from '@finny/shared';
import { z } from 'zod';
import { IEntryViewOptions, maskEntryLines } from './journal-entry.view';
import { IPayOrigin, maskDescriptionOf } from './journal-payroll.rules';

/**
 * Data-design 3.5: the shape `before` and `after` of `journal_entry_revisions` are written in. A
 * row keeps the version it was written with, so that a later shape can still read an old row.
 */
const SNAPSHOT_SCHEMA_VERSION = 1;

const codedRefSchema = z.object({ id: z.string(), code: z.string(), name: z.string() });

const lineSchema = z.object({
  id: z.string(),
  lineNo: z.number(),
  pairNo: z.number().nullable(),
  account: codedRefSchema,
  debit: z.number(),
  credit: z.number(),
  partner: codedRefSchema.nullable(),
  employee: codedRefSchema.nullable(),
  department: codedRefSchema.nullable(),
  expenseItem: codedRefSchema.nullable(),
  project: codedRefSchema.nullable(),
  projectItem: codedRefSchema.nullable(),
  fundSource: codedRefSchema.nullable(),
  dueDate: z.string().nullable(),
  foreignAmount: z.string().nullable(),
  lineExchangeRate: z.string().nullable(),
  rateType: z.enum(EExchangeRateType).nullable(),
  suggestedBookRate: z.string().nullable(),
  rateOverrideReason: z.string().nullable(),
  description: z.string().nullable(),
  // Not in the snapshots of before v0.4.0.
  isDeductible: z.boolean().nullable().default(null),
  contraAccountText: z.string(),
  roundingAdjusted: z.boolean(),
  payrollMasked: z.boolean(),
});

const attachmentSchema = z.object({
  id: z.string(),
  storedFileId: z.string(),
  fileName: z.string(),
  byteSize: z.number(),
  purpose: z.enum(EJournalAttachmentPurpose),
  fileCategory: z.string().nullable(),
  note: z.string().nullable(),
  attachedBy: z.object({ id: z.string(), name: z.string() }),
  attachedAt: z.string(),
  version: z.number(),
});

const cashFlowLineSchema = z.object({
  id: z.string(),
  version: z.number(),
  lineNo: z.number(),
  groupNo: z.number(),
  partNo: z.number(),
  direction: z.enum(ECashFlowDirection),
  amount: z.number(),
  contraAccountText: z.string(),
  classification: z.enum(ECashFlowClassification),
  indicator: codedRefSchema.nullable(),
  source: z.enum(ECashFlowIndicatorSource),
});

/**
 * What a revision keeps of the entry: what "Xem bản chụp" shows, each reference with the code and
 * the name it had then (data-design 3.5). The lines are kept unmasked: who may read pay is decided
 * when the snapshot is read (QT-59 d).
 */
const snapshotSchema = z.object({
  postingDate: z.string(),
  documentDate: z.string().nullable(),
  documentType: codedRefSchema.nullable(),
  documentNumber: z.string().nullable(),
  description: z.string(),
  currencyCode: z.string(),
  exchangeRate: z.string(),
  template: codedRefSchema.nullable(),
  totalAmount: z.number(),
  lines: z.array(lineSchema),
  attachments: z.array(attachmentSchema),
  cashFlowLines: z.array(cashFlowLineSchema),
});

const storedSnapshotSchema = snapshotSchema.extend({
  schemaVersion: z.literal(SNAPSHOT_SCHEMA_VERSION),
});

type TStoredSnapshot = z.infer<typeof storedSnapshotSchema>;

/**
 * The entry as a revision keeps it, read with every pay line shown. Parsed, so that only the
 * fields of the snapshot are stored, as a plain JSON object.
 */
export const composeRevisionSnapshot = (entry: IJournalEntry): TStoredSnapshot =>
  storedSnapshotSchema.parse({ ...entry, schemaVersion: SNAPSHOT_SCHEMA_VERSION });

/** A stored snapshot with every pay line shown, as the version it was written with, then without it. */
export const parseRevisionSnapshot = (stored: unknown): TJournalRevisionSnapshot =>
  snapshotSchema.parse(storedSnapshotSchema.parse(stored));

/** A stored snapshot as route 3.6 answers it, pay hidden from who may not see it (QT-59 d). */
export const readRevisionSnapshot = (
  stored: unknown,
  entry: { id: string } & IPayOrigin,
  options: IEntryViewOptions,
): TJournalRevisionSnapshot => {
  const snapshot = parseRevisionSnapshot(stored);
  return {
    ...snapshot,
    description: maskDescriptionOf({ ...entry, description: snapshot.description }, options) ?? '',
    lines: maskEntryLines(entry, snapshot.lines, options),
  };
};
