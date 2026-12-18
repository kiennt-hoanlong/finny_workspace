import {
  ACCOUNTING_CURRENCY,
  DOCUMENT_NUMBER_MAX_LENGTH,
  EDocumentNumberSource,
  EJournalEntryInputMode,
  JOURNAL_DESCRIPTION_MAX_LENGTH,
  JOURNAL_LINES_MIN,
} from '@finny/shared';
import { z } from 'zod';

import { codedRefSchema, getVnTodayIso } from '@/lib';

/**
 * One row of "Các dòng Nợ Có". What a row points at is kept with its code and name, so that a cell
 * shows it without asking the server again. Messages are i18n keys of the `journal` namespace.
 */
export const entryLineFormSchema = z.object({
  /** Of a line already saved: it is changed in place. */
  id: z.string().optional(),
  account: codedRefSchema.nullable(),
  debit: z.number().nullable(),
  credit: z.number().nullable(),
  partner: codedRefSchema.nullable(),
  employee: codedRefSchema.nullable(),
  department: codedRefSchema.nullable(),
  expenseItem: codedRefSchema.nullable(),
  fundSource: codedRefSchema.nullable(),
  dueDate: z.string().nullable(),
  description: z.string().max(JOURNAL_DESCRIPTION_MAX_LENGTH),
});

export type TEntryLineFormValues = z.infer<typeof entryLineFormSchema>;

export const EMPTY_ENTRY_LINE: TEntryLineFormValues = {
  account: null,
  debit: null,
  credit: null,
  partner: null,
  employee: null,
  department: null,
  expenseItem: null,
  fundSource: null,
  dueDate: null,
  description: '',
};

/** A row nothing was typed in: it is not sent, and takes no line number. */
export const isBlankEntryLine = (line: TEntryLineFormValues): boolean =>
  Object.entries(line).every(([key, value]) => key === 'id' || value === null || value === '');

/**
 * Bảng 4.2a and 4.2b as the form holds them. Only what keeps the form from being sent is checked
 * here (UC 4.2 9a); the server finds the rest and answers the whole list at once.
 */
export const entryFormSchema = z
  .object({
    postingDate: z
      .string()
      .nullable()
      .refine((day) => Boolean(day), 'entryForm.error.postingDateRequired'),
    documentDate: z.string().nullable(),
    /** Empty: none chosen. */
    documentTypeId: z.string(),
    documentNumberSource: z.enum(EDocumentNumberSource),
    /** What the user typed; the number the system expects is not kept here. */
    documentNumber: z.string().max(DOCUMENT_NUMBER_MAX_LENGTH),
    description: z.string().max(JOURNAL_DESCRIPTION_MAX_LENGTH),
    currencyCode: z.string(),
    exchangeRate: z
      .number()
      .nullable()
      .refine((rate) => rate !== null && rate > 0, 'entryForm.error.exchangeRateRequired'),
    template: codedRefSchema.nullable(),
    inputMode: z.enum(EJournalEntryInputMode),
    lines: z.array(entryLineFormSchema),
  })
  .superRefine(({ lines }, ctx) => {
    lines.forEach((line, index) => {
      if (line.account !== null || isBlankEntryLine(line)) return;
      ctx.addIssue({
        code: 'custom',
        path: ['lines', index, 'account'],
        message: 'entryForm.error.accountRequired',
      });
    });
  });

export type TEntryFormValues = z.infer<typeof entryFormSchema>;

/** UC 4.2 bước 2: dated today, in dong at a rate of 1, with two empty rows. */
export const getNewEntryFormValues = (today = getVnTodayIso()): TEntryFormValues => ({
  postingDate: today,
  documentDate: today,
  documentTypeId: '',
  documentNumberSource: EDocumentNumberSource.System,
  documentNumber: '',
  description: '',
  currencyCode: ACCOUNTING_CURRENCY,
  exchangeRate: 1,
  template: null,
  inputMode: EJournalEntryInputMode.Line,
  lines: Array.from({ length: JOURNAL_LINES_MIN }, () => ({ ...EMPTY_ENTRY_LINE })),
});
