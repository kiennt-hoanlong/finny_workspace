import {
  ACCOUNTING_CURRENCY,
  DOCUMENT_NUMBER_MAX_LENGTH,
  EDocumentNumberSource,
  EEntrySide,
  EExchangeRateType,
  EJournalEntryInputMode,
  JOURNAL_DESCRIPTION_MAX_LENGTH,
  JOURNAL_LINE_DESCRIPTION_MAX_LENGTH,
  JOURNAL_LINES_MIN,
  JOURNAL_REVERSAL_BASIS_MAX_LENGTH,
} from '@finny/shared';
import { z } from 'zod';

import {
  codedRefSchema,
  DATE_INVALID_KEY,
  dayBoxSchema,
  getVnTodayIso,
  isUnreadableDay,
} from '@/lib';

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
  /** A text that is no real day is refused for the way chosen only, in `entryFormSchema`. */
  dueDate: z.string().nullable(),
  description: z.string().max(JOURNAL_LINE_DESCRIPTION_MAX_LENGTH),
  /**
   * QT-15: set only on a line in a foreign currency whose account tracks it. The user types the
   * foreign amount and the rate of the line; its dong is worked out on `side` and not typed.
   */
  rateType: z.enum(EExchangeRateType).nullable(),
  foreignAmount: z.number().nullable(),
  lineExchangeRate: z.number().nullable(),
  side: z.enum(EEntrySide).nullable(),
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
  rateType: null,
  foreignAmount: null,
  lineExchangeRate: null,
  side: null,
};

/** A row nothing was typed in: it is not sent, and takes no line number. */
export const isBlankEntryLine = (line: TEntryLineFormValues): boolean =>
  Object.entries(line).every(([key, value]) => key === 'id' || value === null || value === '');

/** What one side of a pair holds besides its account: "Chi tiết bên Nợ", "Chi tiết bên Có". */
export const entrySideFormSchema = z.object({
  partner: codedRefSchema.nullable(),
  employee: codedRefSchema.nullable(),
  department: codedRefSchema.nullable(),
  expenseItem: codedRefSchema.nullable(),
  fundSource: codedRefSchema.nullable(),
  dueDate: z.string().nullable(),
});

export type TEntrySideFormValues = z.infer<typeof entrySideFormSchema>;

export const EMPTY_ENTRY_SIDE: TEntrySideFormValues = {
  partner: null,
  employee: null,
  department: null,
  expenseItem: null,
  fundSource: null,
  dueDate: null,
};

/**
 * One row of "Cặp Nợ Có" (UC 4.2 bước 4): a debit account, a credit account and one amount. It is
 * sent as two lines of the same `pairNo`.
 */
export const entryPairFormSchema = z.object({
  /** Of the two lines of a pair already saved. */
  debitLineId: z.string().optional(),
  creditLineId: z.string().optional(),
  debitAccount: codedRefSchema.nullable(),
  creditAccount: codedRefSchema.nullable(),
  amount: z.number().nullable(),
  description: z.string().max(JOURNAL_LINE_DESCRIPTION_MAX_LENGTH),
  debit: entrySideFormSchema,
  credit: entrySideFormSchema,
});

export type TEntryPairFormValues = z.infer<typeof entryPairFormSchema>;

export const EMPTY_ENTRY_PAIR: TEntryPairFormValues = {
  debitAccount: null,
  creditAccount: null,
  amount: null,
  description: '',
  debit: EMPTY_ENTRY_SIDE,
  credit: EMPTY_ENTRY_SIDE,
};

/** Rows of "Cặp Nợ Có" a new form opens with, as drawn (Figma 739:93758). */
const NEW_PAIR_ROWS = 2;

const isBlankSide = (side: TEntrySideFormValues): boolean =>
  Object.values(side).every((value) => value === null);

export const isBlankEntryPair = (pair: TEntryPairFormValues): boolean =>
  pair.debitAccount === null &&
  pair.creditAccount === null &&
  pair.amount === null &&
  pair.description === '' &&
  isBlankSide(pair.debit) &&
  isBlankSide(pair.credit);

const postingDateSchema = dayBoxSchema.refine(
  (day) => Boolean(day),
  'entryForm.error.postingDateRequired',
);

/**
 * Bảng 4.2a and 4.2b as the form holds them. Only what keeps the form from being sent is checked
 * here (UC 4.2 9a); the server finds the rest and answers the whole list at once.
 */
export const entryFormSchema = z
  .object({
    postingDate: postingDateSchema,
    documentDate: dayBoxSchema,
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
    /** The rows of "Cặp Nợ Có"; only those of the way chosen are sent. */
    pairs: z.array(entryPairFormSchema),
    /**
     * Of a saved entry: its lines whose cash flow someone split or put under another indicator. The
     * form does not say of them that the system fills the indicator in.
     */
    chosenCashFlowLineIds: z.array(z.string()),
  })
  .superRefine(({ inputMode, lines, pairs }, ctx) => {
    const refuse = (path: (string | number)[], message: string): void => {
      ctx.addIssue({ code: 'custom', path, message });
    };
    if (inputMode === EJournalEntryInputMode.Pair) {
      pairs.forEach((pair, index) => {
        if (isBlankEntryPair(pair)) return;
        if (pair.debitAccount === null) {
          refuse(['pairs', index, 'debitAccount'], 'entryForm.error.debitAccountRequired');
        }
        if (pair.creditAccount === null) {
          refuse(['pairs', index, 'creditAccount'], 'entryForm.error.creditAccountRequired');
        }
        (['debit', 'credit'] as const).forEach((side) => {
          if (isUnreadableDay(pair[side].dueDate)) {
            refuse(['pairs', index, side, 'dueDate'], DATE_INVALID_KEY);
          }
        });
      });
      return;
    }
    lines.forEach((line, index) => {
      if (isBlankEntryLine(line)) return;
      if (line.account === null)
        refuse(['lines', index, 'account'], 'entryForm.error.accountRequired');
      if (isUnreadableDay(line.dueDate)) refuse(['lines', index, 'dueDate'], DATE_INVALID_KEY);
      // QT-15 b: a line in a foreign currency has its foreign amount and its rate.
      if (line.rateType === null) return;
      if ((line.foreignAmount ?? 0) <= 0) {
        refuse(['lines', index, 'foreignAmount'], 'entryForm.error.foreignAmountRequired');
      }
      if ((line.lineExchangeRate ?? 0) <= 0) {
        refuse(['lines', index, 'lineExchangeRate'], 'entryForm.error.lineRateRequired');
      }
    });
  });

export type TEntryFormValues = z.infer<typeof entryFormSchema>;

/**
 * What may be changed of a draft reversal (G3): its posting date and "Căn cứ quy định", both
 * required as on the page "Đảo bút toán" (QT-21). Its files are kept outside the form.
 */
export const reversalDraftFormSchema = z.object({
  postingDate: postingDateSchema,
  reversalBasis: z
    .string()
    .trim()
    .min(1, 'entryForm.reversal.basisRequired')
    .max(JOURNAL_REVERSAL_BASIS_MAX_LENGTH),
});

export type TReversalDraftFormValues = z.input<typeof reversalDraftFormSchema>;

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
  pairs: Array.from({ length: NEW_PAIR_ROWS }, () => ({ ...EMPTY_ENTRY_PAIR })),
  chosenCashFlowLineIds: [],
});
