import {
  EFiscalYearFileKind,
  ELedgerCheckType,
  ELockStatus,
  EPeriodLedgerCheckOutcome,
  EPeriodLockAction,
  EPeriodLockConditionCode,
  EPeriodReopenOutcome,
  PERIOD_LOCK_REASON_MAX_LENGTH,
  TAX_NOTICE_NO_MAX_LENGTH,
  UPLOAD_FILE_MAX_BYTES,
} from '@finny/shared';
import { z } from 'zod';

import { isDocumentFile } from '@/features/stored-file';
import { dayBoxSchema } from '@/lib';
import { readIsoDate } from '@mindra-ui';

import type {
  IAccountingPeriodListItem,
  IFiscalYearDefaults,
  IFiscalYearDetail,
  IFiscalYearFile,
  IPeriodLedgerCheckResult,
  IPeriodLockCondition,
  IPeriodLockEventView,
  IPeriodLockPreview,
  IPeriodReopenResult,
} from '@finny/shared';

/** Backend responses are external data: parse them against the contract in `@finny/shared`. */
export const fiscalYearFileSchema = z.object({
  id: z.string(),
  fileName: z.string(),
  sizeBytes: z.number(),
}) satisfies z.ZodType<IFiscalYearFile>;

export const fiscalYearSchema = z.object({
  id: z.string(),
  year: z.number(),
  startDate: z.string(),
  endDate: z.string(),
  status: z.enum(ELockStatus),
  periodCount: z.number(),
  lockedPeriodCount: z.number(),
  taxNoticeNo: z.string().nullable(),
  taxNoticeDate: z.string().nullable(),
  taxNoticeFile: fiscalYearFileSchema.nullable(),
  fsIssuedOn: z.string().nullable(),
  fsFile: fiscalYearFileSchema.nullable(),
  isFirstYear: z.boolean(),
  firstPeriodStart: z.string().nullable(),
  areDatesLocked: z.boolean(),
  isFirstPeriodLocked: z.boolean(),
  hasEntries: z.boolean(),
  updatedAt: z.string(),
  /** UC 4.3 3c: a new issue date or statements file waiting for the CEO. */
  pendingStatementsChange: z
    .object({
      requestId: z.string(),
      fsIssuedOn: z.string().nullable(),
      fsFile: fiscalYearFileSchema.nullable(),
      requesterName: z.string(),
      canWithdraw: z.boolean(),
    })
    .nullable(),
  /** QT-87 c: the statements files a confirmed change replaced, "Đã thay". */
  replacedFsFiles: z.array(
    z.object({
      id: z.string(),
      fileName: z.string(),
      sizeBytes: z.number(),
      replacedAt: z.string(),
    }),
  ),
}) satisfies z.ZodType<IFiscalYearDetail>;

export const fiscalYearListSchema = z.array(fiscalYearSchema);

export const accountingPeriodSchema = z.object({
  id: z.string(),
  number: z.number(),
  startDate: z.string(),
  endDate: z.string(),
  status: z.enum(ELockStatus),
  isPreLocked: z.boolean(),
  lockedByName: z.string().nullable(),
  lockedAt: z.string().nullable(),
  ledgerHash: z.string().nullable(),
  pendingReopen: z
    .object({ requestId: z.string(), requesterName: z.string(), canWithdraw: z.boolean() })
    .nullable(),
  rights: z.object({
    canLock: z.boolean(),
    canReopen: z.boolean(),
    reopenNeedsApproval: z.boolean(),
    canCheckLedger: z.boolean(),
  }),
}) satisfies z.ZodType<IAccountingPeriodListItem>;

export const accountingPeriodListSchema = z.array(accountingPeriodSchema);

export const periodLockConditionSchema = z.object({
  number: z.number(),
  code: z.enum(EPeriodLockConditionCode),
  isMet: z.boolean(),
  mentions: z.array(z.string()),
  isAwaitingSource: z.boolean(),
  /** 3a: the earliest period still open, with its year, for the link to it. */
  blockingPeriod: z
    .object({ periodId: z.string(), fiscalYearId: z.string(), period: z.string() })
    .optional(),
  /** 3d: the reconciliation run when "Khóa kỳ" was pressed, for its sentence and link. */
  reconciliation: z
    .object({ runId: z.string(), isFinished: z.boolean(), discrepancyCount: z.number() })
    .optional(),
  /** 3h: the data incidents nobody resolved. */
  openIncidents: z
    .array(
      z.object({
        id: z.string(),
        checkType: z.enum(ELedgerCheckType),
        period: z.object({ id: z.string(), startDate: z.string(), endDate: z.string() }),
        openedAt: z.string(),
      }),
    )
    .optional(),
}) satisfies z.ZodType<IPeriodLockCondition>;

/** What "Khóa kỳ" opens with (UC 4.4 bước 3, 4, 3i, 4a, 4b, 4c). */
export const periodLockPreviewSchema = z.object({
  periodId: z.string(),
  period: z.string(),
  companyName: z.string(),
  conditions: z.array(periodLockConditionSchema),
  areConditionsMet: z.boolean(),
  unclassifiedCash: z.object({ count: z.number(), total: z.number() }).nullable(),
  canOpenUnclassifiedCash: z.boolean(),
  expiringReopen: z.object({ requestId: z.string(), period: z.string() }).nullable(),
  unsettledAccounts: z.array(
    z.object({ accountId: z.string(), code: z.string(), balance: z.number() }),
  ),
}) satisfies z.ZodType<IPeriodLockPreview>;

export const periodReopenResultSchema = z.object({
  outcome: z.enum(EPeriodReopenOutcome),
  period: accountingPeriodSchema,
}) satisfies z.ZodType<IPeriodReopenResult>;

export const periodLockEventSchema = z.object({
  id: z.string(),
  action: z.enum(EPeriodLockAction),
  actorName: z.string(),
  occurredAt: z.string(),
  reason: z.string().nullable(),
  ledgerHash: z.string().nullable(),
  unclassifiedCashCount: z.number(),
  unclassifiedCashTotal: z.number(),
  isLedgerChanged: z.boolean(),
}) satisfies z.ZodType<IPeriodLockEventView>;

export const periodLockHistorySchema = z.array(periodLockEventSchema);

export const periodLedgerCheckSchema = z.object({
  periodId: z.string(),
  period: z.string(),
  isMatched: z.boolean(),
  outcome: z.enum(EPeriodLedgerCheckOutcome),
  checkedAt: z.string(),
}) satisfies z.ZodType<IPeriodLedgerCheckResult>;

/**
 * The reason of "Khóa kỳ" (optional) and of "Mở lại kỳ" (required, 3a), up to 1.000 characters
 * (Bảng 4.4 row 3). Messages are keys of the `fiscalYear` namespace.
 */
const periodReason = z
  .string()
  .max(PERIOD_LOCK_REASON_MAX_LENGTH, 'error.PERIOD_LOCK_REASON_TOO_LONG');

export const periodLockFormSchema = z.object({ reason: periodReason });

export const periodReopenFormSchema = z.object({
  reason: periodReason.refine(
    (value) => value.trim() !== '',
    'error.PERIOD_REOPEN_REASON_REQUIRED',
  ),
});

export type TPeriodReasonValues = z.infer<typeof periodLockFormSchema>;

export const fiscalYearDefaultsSchema = z.object({
  isFirstYear: z.boolean(),
  year: z.number(),
  startDate: z.string(),
  endDate: z.string(),
  canChooseFirstPeriod: z.boolean(),
}) satisfies z.ZodType<IFiscalYearDefaults>;

/** A sentence a page shows on arrival, carried in the state of the navigation. */
export const fiscalYearNoticeSchema = z.object({
  text: z.string(),
  tone: z.enum(['success', 'warning', 'destructive']),
});

export const fiscalYearNoticeStateSchema = z.object({
  notices: z.array(fiscalYearNoticeSchema),
});

/** A year is four digits, never starting with 0 (Bảng 4.3 row 2). */
export const FISCAL_YEAR_PATTERN = /^[1-9]\d{3}$/;

/**
 * A file of the form: one the year holds already (`id`), or one just picked (`file`), which is
 * uploaded when the form is saved.
 */
const formFileSchema = (tooLargeKey: string) =>
  z
    .object({
      id: z.string().nullable(),
      fileName: z.string(),
      file: z.instanceof(File).nullable(),
    })
    .nullable()
    .refine(
      (value) => !value?.file || isDocumentFile(value.file),
      'error.UPLOAD_FILE_TYPE_NOT_ALLOWED',
    )
    .refine((value) => !value?.file || value.file.size <= UPLOAD_FILE_MAX_BYTES, tooLargeKey);

/**
 * The form of Bảng 4.3, for "Mở năm tài chính" and "Sửa". The messages are keys of the
 * `fiscalYear` namespace. The rules between years (5a to 5f) are the backend's.
 */
export const fiscalYearFormSchema = z
  .object({
    year: z.string().min(1, 'error.yearRequired').regex(FISCAL_YEAR_PATTERN, 'error.yearDigits'),
    startDate: dayBoxSchema,
    endDate: dayBoxSchema,
    /** First day of the chosen period; empty on a year that is not the first. */
    firstPeriodStart: z.string(),
    taxNoticeNo: z.string().trim().max(TAX_NOTICE_NO_MAX_LENGTH),
    taxNoticeDate: dayBoxSchema,
    taxNoticeFile: formFileSchema('error.fileTooLarge'),
    fsIssuedOn: dayBoxSchema,
    fsFile: formFileSchema('error.fileTooLarge'),
  })
  .superRefine(({ startDate, endDate }, context) => {
    const report = (path: string, message: string): void => {
      context.addIssue({ code: 'custom', path: [path], message });
    };
    if (startDate === null) report('startDate', 'error.startDateRequired');
    if (endDate === null) report('endDate', 'error.endDateRequired');
    // Compared once both are real days: a text that is no day has its own sentence.
    const [firstDay, lastDay] = [readIsoDate(startDate), readIsoDate(endDate)];
    if (firstDay !== null && lastDay !== null && lastDay <= firstDay) {
      report('endDate', `error.FISCAL_YEAR_END_NOT_AFTER_START`);
    }
  });

export type TFiscalYearFormValues = z.infer<typeof fiscalYearFormSchema>;
export type TFiscalYearFormFile = NonNullable<TFiscalYearFormValues['taxNoticeFile']>;
export type TFiscalYearNotice = z.infer<typeof fiscalYearNoticeSchema>;

/** The two file fields of the form, by the kind of file each holds. */
export const FILE_FIELD_BY_KIND = {
  [EFiscalYearFileKind.TaxNotice]: 'taxNoticeFile',
  [EFiscalYearFileKind.Statements]: 'fsFile',
} as const;
