import {
  EJournalHistoryAction,
  ELedgerCheckType,
  ELedgerIntegrityRunKind,
  EMisaEntryLabel,
  EMisaEntryState,
  EMisaExportBlockerCode,
  EMisaExportNoticeCode,
  OFF_BOOK_ENTRY_STATUSES,
} from '@finny/shared';
import { z } from 'zod';

import { journalEntryDetailSchema } from '@/features/journal';
import { codedRefSchema, paginatedSchema, paginationMetaSchema, userRefSchema } from '@/lib';

import type {
  ICancelledEntriesPrint,
  IGeneralJournalLine,
  IGeneralJournalMeta,
  IGeneralJournalPrint,
  IJournalEntryListItem,
  IJournalEntryPrint,
  IJournalHistoryEntry,
  ILedgerIntegrity,
  IMisaEntryStanding,
  IMisaExport,
  IMisaExportCheck,
  IMisaNewPartners,
} from '@finny/shared';

import type { IGeneralJournalPage } from './types';

const calendarDaySchema = z.iso.date();
const momentSchema = z.iso.datetime();

/** Where an entry stands in the MISA version of the books. */
export const misaStandingSchema = z.object({
  state: z.enum(EMisaEntryState),
  labels: z.array(z.enum(EMisaEntryLabel)),
}) satisfies z.ZodType<IMisaEntryStanding>;

const generalJournalLineSchema = z.object({
  entryId: z.string(),
  entryNumber: z.string(),
  lineNo: z.number(),
  lineId: z.string(),
  postingDate: calendarDaySchema,
  documentNumber: z.string(),
  documentDate: calendarDaySchema,
  description: z.string().nullable(),
  account: codedRefSchema,
  contraAccountText: z.string(),
  debit: z.number(),
  credit: z.number(),
  postedAt: momentSchema,
  missingAttachment: z.boolean(),
  needsMisaReexport: z.boolean(),
  payrollMasked: z.boolean(),
  misa: misaStandingSchema.nullable().default(null),
}) satisfies z.ZodType<IGeneralJournalLine>;

const generalJournalMetaSchema = paginationMetaSchema.extend({
  range: z.object({ from: calendarDaySchema, to: calendarDaySchema }),
  totalDebit: z.number(),
  totalCredit: z.number(),
  // The backend before v0.4.0 does not say it.
  includesHiddenPay: z.boolean().default(false),
  needsMisaReexportCount: z.number(),
  companyHasEntries: z.boolean(),
  canExportMisa: z.boolean(),
}) satisfies z.ZodType<IGeneralJournalMeta>;

/** `GET /general-journal`: one page of "Sổ Nhật ký chung", with its totals. */
export const generalJournalPageSchema = z.object({
  items: z.array(generalJournalLineSchema),
  meta: generalJournalMetaSchema,
}) satisfies z.ZodType<IGeneralJournalPage>;

/** `GET /journal-entries`: one page of the tab "Bút toán nháp và đã hủy". */
export const journalEntryListPageSchema = paginatedSchema(
  z.object({
    id: z.string(),
    status: z.enum(OFF_BOOK_ENTRY_STATUSES),
    entryNumber: z.string().nullable(),
    postingDate: calendarDaySchema,
    documentNumber: z.string().nullable(),
    expectedDocumentNumber: z.string().nullable(),
    description: z.string().nullable(),
    totalAmount: z.number(),
    cancelledBy: userRefSchema.nullable(),
    cancelledAt: momentSchema.nullable(),
    cancelReason: z.string().nullable(),
    needsMisaReexport: z.boolean(),
    payrollMasked: z.boolean(),
  }) satisfies z.ZodType<IJournalEntryListItem>,
);

/** What the answer of every print starts with (`IBookPrintHead`). */
export const bookPrintHeadShape = {
  companyName: z.string(),
  printedBy: z.string(),
  printedAt: momentSchema,
};

/** `POST /general-journal/prints`. */
export const generalJournalPrintSchema = z.object({
  ...bookPrintHeadShape,
  range: z.object({ from: calendarDaySchema, to: calendarDaySchema }),
  filters: z.object({
    account: codedRefSchema.nullable(),
    documentType: codedRefSchema.nullable(),
    partner: codedRefSchema.nullable(),
    employee: codedRefSchema.nullable(),
    createdBy: userRefSchema.nullable(),
  }),
  hasOpenPeriod: z.boolean(),
  lines: z.array(
    z.object({
      entryId: z.string(),
      entryNumber: z.string(),
      lineNo: z.number(),
      postingDate: calendarDaySchema,
      documentNumber: z.string(),
      description: z.string().nullable(),
      accountCode: z.string(),
      debit: z.number(),
      credit: z.number(),
    }),
  ),
  totalDebit: z.number(),
  totalCredit: z.number(),
  includesHiddenPay: z.boolean().default(false),
}) satisfies z.ZodType<IGeneralJournalPrint>;

/** `POST /journal-entries/:id/prints`. */
export const journalEntryPrintSchema = z.object({
  ...bookPrintHeadShape,
  entry: journalEntryDetailSchema,
}) satisfies z.ZodType<IJournalEntryPrint>;

/** `POST /journal-entries/cancelled-prints`. */
export const cancelledEntriesPrintSchema = z.object({
  ...bookPrintHeadShape,
  fiscalYear: z.number(),
  entries: z.array(
    z.object({
      id: z.string(),
      entryNumber: z.string().nullable(),
      postingDate: calendarDaySchema,
      documentTypeName: z.string().nullable(),
      documentNumber: z.string().nullable(),
      description: z.string().nullable(),
      totalAmount: z.number(),
      cancelledBy: userRefSchema.nullable(),
      cancelledAt: momentSchema.nullable(),
      cancelReason: z.string().nullable(),
    }),
  ),
}) satisfies z.ZodType<ICancelledEntriesPrint>;

/** `GET /journal-entries/:id/history`: the milestones of one entry, newest first. */
export const journalHistorySchema = z.array(
  z.object({
    id: z.string(),
    action: z.enum(EJournalHistoryAction),
    actor: userRefSchema.nullable(),
    at: momentSchema,
  }) satisfies z.ZodType<IJournalHistoryEntry>,
);

/** `GET /misa-exports/new-partners`. */
export const misaNewPartnersSchema = z.object({
  hasNewPartners: z.boolean(),
}) satisfies z.ZodType<IMisaNewPartners>;

/** `POST /misa-exports/check`. */
export const misaExportCheckSchema = z.object({
  entryCount: z.number(),
  lineCount: z.number(),
  blockers: z.array(
    z.object({
      code: z.enum(EMisaExportBlockerCode),
      accountCode: z.string().nullable(),
      postingDate: calendarDaySchema.nullable(),
    }),
  ),
  notices: z.array(z.object({ code: z.enum(EMisaExportNoticeCode) })),
}) satisfies z.ZodType<IMisaExportCheck>;

/** `POST /misa-exports`, and a row of `GET /misa-exports`. */
export const misaExportSchema = z.object({
  id: z.string(),
  exportNo: z.number(),
  periodId: z.string(),
  onlyNew: z.boolean(),
  entryCount: z.number(),
  lineCount: z.number(),
  manualEntryCount: z.number(),
  fileName: z.string(),
  exportedBy: userRefSchema,
  exportedAt: momentSchema,
}) satisfies z.ZodType<IMisaExport>;

export const misaExportPageSchema = paginatedSchema(misaExportSchema);

/** `GET /ledger/integrity`. */
export const ledgerIntegritySchema = z.object({
  lastRun: z.object({ kind: z.enum(ELedgerIntegrityRunKind), finishedAt: momentSchema }).nullable(),
  openIncidents: z.array(
    z.object({
      id: z.string(),
      checkType: z.enum(ELedgerCheckType),
      period: z.object({
        id: z.string(),
        startDate: calendarDaySchema,
        endDate: calendarDaySchema,
      }),
      openedAt: momentSchema,
    }),
  ),
}) satisfies z.ZodType<ILedgerIntegrity>;
