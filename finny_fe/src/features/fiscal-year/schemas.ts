import {
  EFiscalYearFileKind,
  ELockStatus,
  FISCAL_YEAR_FILE_MAX_BYTES,
  TAX_NOTICE_NO_MAX_LENGTH,
} from '@finny/shared';
import { z } from 'zod';

import type {
  IAccountingPeriodView,
  IFiscalYearDefaults,
  IFiscalYearFile,
  IFiscalYearView,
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
  updatedAt: z.string(),
}) satisfies z.ZodType<IFiscalYearView>;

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
}) satisfies z.ZodType<IAccountingPeriodView>;

export const accountingPeriodListSchema = z.array(accountingPeriodSchema);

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
    .refine((value) => !value?.file || value.file.size <= FISCAL_YEAR_FILE_MAX_BYTES, tooLargeKey);

/**
 * The form of Bảng 4.3, for "Mở năm tài chính" and "Sửa". The messages are keys of the
 * `fiscalYear` namespace. The rules between years (5a to 5f) are the backend's.
 */
export const fiscalYearFormSchema = z
  .object({
    year: z.string().min(1, 'error.yearRequired').regex(FISCAL_YEAR_PATTERN, 'error.yearDigits'),
    startDate: z.string().nullable(),
    endDate: z.string().nullable(),
    /** First day of the chosen period; empty on a year that is not the first. */
    firstPeriodStart: z.string(),
    taxNoticeNo: z.string().trim().max(TAX_NOTICE_NO_MAX_LENGTH),
    taxNoticeDate: z.string().nullable(),
    taxNoticeFile: formFileSchema('error.taxNoticeFileTooLarge'),
    fsIssuedOn: z.string().nullable(),
    fsFile: formFileSchema('error.fsFileTooLarge'),
  })
  .superRefine(({ startDate, endDate }, context) => {
    const report = (path: string, message: string): void => {
      context.addIssue({ code: 'custom', path: [path], message });
    };
    if (startDate === null) report('startDate', 'error.startDateRequired');
    if (endDate === null) report('endDate', 'error.endDateRequired');
    if (startDate !== null && endDate !== null && endDate <= startDate) {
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
