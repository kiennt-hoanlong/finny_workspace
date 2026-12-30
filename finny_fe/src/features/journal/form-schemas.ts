import {
  ACCOUNTING_CURRENCY,
  countCharacters,
  DOCUMENT_NUMBER_MAX_LENGTH,
  EDocumentNumberSource,
  EExchangeRateType,
  EJournalEntryInputMode,
  EJournalIssueCode,
  FOREIGN_AMOUNT_PATTERN,
  JOURNAL_AMOUNT_MAX,
  JOURNAL_DESCRIPTION_MAX_LENGTH,
  JOURNAL_LINE_DESCRIPTION_MAX_LENGTH,
  JOURNAL_LINES_MIN,
} from '@finny/shared';
import { z } from 'zod';

import {
  codedRefSchema,
  DATE_INVALID_KEY,
  dayBoxSchema,
  getVnTodayIso,
  isUnreadableDay,
} from '@/lib';

/** What the due date of a row is worked out of. */
const dueDateBasisSchema = z.object({
  accountId: z.string().nullable(),
  documentDate: z.string().nullable(),
  partnerId: z.string().nullable(),
});

export type TDueDateBasis = z.infer<typeof dueDateBasisSchema>;

const dueDateFields = {
  /**
   * As typed, or as the entry was saved with. Not what the form shows: `fillInDueDates` tells that.
   * A text that is no real day is refused for the way chosen only, in `entryFormSchema`.
   */
  dueDate: z.string().nullable(),
  /** What the row held when its due date was typed or saved; `null` where it never was. */
  dueDateBasis: dueDateBasisSchema.nullable(),
};

/** What the server said of a line already saved, whatever became of its catalogues since. */
const savedLineSchema = z.object({
  /**
   * In the books, with a due date: the account it is on. The date is corrected there, as when the
   * voucher is dated past it (9j), though no line is written to that account any more.
   */
  dueAccountId: z.string().nullable(),
  /** The item that says whether its cost is deductible (`getCostItem`), and what it said. */
  costItemId: z.string().nullable(),
  isDeductible: z.boolean().nullable(),
});

export type TSavedLine = z.infer<typeof savedLineSchema>;

/** The boxes of a line that choose from a catalogue, in the order of its columns. */
export const LINE_REFS = [
  'account',
  'partner',
  'employee',
  'department',
  'expenseItem',
  'project',
  'projectItem',
  'fundSource',
] as const;

export type TLineRef = (typeof LINE_REFS)[number];

/** Of a copied line: the boxes to choose again, left empty as what they named is out of use. */
const stoppedRefsSchema = z.array(z.enum(LINE_REFS));

/**
 * Field 18: the indicators the author chose for the money of a line, each with the cash line it was
 * chosen for. Those the system fills in are not among them: the preview tells them.
 */
const cashFlowChoicesSchema = z.array(
  z.object({ groupNo: z.number(), contraAccountText: z.string(), indicator: codedRefSchema }),
);

export type TCashFlowChoice = z.infer<typeof cashFlowChoicesSchema>[number];

/**
 * One row of "Các dòng Nợ Có". What a row points at is kept with its code and name, so that a cell
 * shows it without asking the server again.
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
  /** The two are set only beside the expense item "Chi phí cho dự án" (field 7). */
  project: codedRefSchema.nullable(),
  projectItem: codedRefSchema.nullable(),
  fundSource: codedRefSchema.nullable(),
  cashFlowChoices: cashFlowChoicesSchema,
  stoppedRefs: stoppedRefsSchema,
  ...dueDateFields,
  /** `null` of a new line, a copied one included. */
  saved: savedLineSchema.nullable(),
  description: z.string(),
  /**
   * UC 4.2 bước 5: the three are set only on a line of an account that tracks the foreign currency of
   * the entry. The user types the foreign amount beside the dong; the rate is worked out of the two.
   */
  rateType: z.enum(EExchangeRateType).nullable(),
  /** The user chose the type, so the form no longer picks one when the line changes. */
  isRateTypeChosen: z.boolean(),
  /** A decimal string, as it is sent: a number does not hold 15 digits and two decimals. */
  foreignAmount: z.string().nullable(),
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
  project: null,
  projectItem: null,
  fundSource: null,
  cashFlowChoices: [],
  stoppedRefs: [],
  dueDate: null,
  dueDateBasis: null,
  saved: null,
  description: '',
  rateType: null,
  isRateTypeChosen: false,
  foreignAmount: null,
};

/** Kept beside what a row holds: none of them makes it a filled one. */
const UNTYPED_KEYS = ['id', 'cashFlowChoices', 'dueDateBasis', 'saved', 'stoppedRefs'];

const holdsNothing = (row: object): boolean =>
  Object.entries(row).every(
    ([key, value]) =>
      UNTYPED_KEYS.includes(key) || value === null || value === '' || value === false,
  );

/** A row nothing was typed in: it is not sent, and takes no line number. */
export const isBlankEntryLine = (line: TEntryLineFormValues): boolean => holdsNothing(line);

/** What one side of a pair holds besides its account: "Chi tiết bên Nợ", "Chi tiết bên Có". */
export const entrySideFormSchema = z.object({
  partner: codedRefSchema.nullable(),
  employee: codedRefSchema.nullable(),
  department: codedRefSchema.nullable(),
  expenseItem: codedRefSchema.nullable(),
  project: codedRefSchema.nullable(),
  projectItem: codedRefSchema.nullable(),
  fundSource: codedRefSchema.nullable(),
  cashFlowChoices: cashFlowChoicesSchema,
  /** The account of the side among them, though the pair holds it. */
  stoppedRefs: stoppedRefsSchema,
  ...dueDateFields,
  /** `null` of a new line, a copied one included. */
  saved: savedLineSchema.nullable(),
});

export type TEntrySideFormValues = z.infer<typeof entrySideFormSchema>;

export const EMPTY_ENTRY_SIDE: TEntrySideFormValues = {
  partner: null,
  employee: null,
  department: null,
  expenseItem: null,
  project: null,
  projectItem: null,
  fundSource: null,
  cashFlowChoices: [],
  stoppedRefs: [],
  dueDate: null,
  dueDateBasis: null,
  saved: null,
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
  description: z.string(),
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

export const isBlankEntryPair = (pair: TEntryPairFormValues): boolean =>
  pair.debitAccount === null &&
  pair.creditAccount === null &&
  pair.amount === null &&
  pair.description === '' &&
  holdsNothing(pair.debit) &&
  holdsNothing(pair.credit);

const postingDateSchema = dayBoxSchema.refine(
  (day) => Boolean(day),
  'entryForm.error.postingDateRequired',
);

const isAmountTooLong = (amount: number | null): boolean => (amount ?? 0) > JOURNAL_AMOUNT_MAX;

const isLineTextTooLong = (text: string): boolean =>
  countCharacters(text) > JOURNAL_LINE_DESCRIPTION_MAX_LENGTH;

/**
 * Bảng 4.2a and 4.2b as the form holds them. Only what keeps the form from being sent is checked
 * here (UC 4.2 9a); the server finds the rest and answers the whole list at once. Messages are i18n
 * keys of the `journal` namespace, or the code of the issue the server would answer for what is past
 * the limit of its box. No box takes that as it is typed: it was pasted, or saved with the entry
 * while the limit was higher.
 */
export const entryFormSchema = z
  .object({
    postingDate: postingDateSchema,
    documentDate: dayBoxSchema,
    /** Empty: none chosen. */
    documentTypeId: z.string(),
    /** The type of the entry the form was filled from: named even once it is out of use. */
    savedType: codedRefSchema.nullable(),
    /** The type of the entry copied is out of use: its box is empty, to choose again. */
    isTypeStopped: z.boolean(),
    documentNumberSource: z.enum(EDocumentNumberSource),
    /** What the user typed; the number the system expects is not kept here. */
    documentNumber: z.string().max(DOCUMENT_NUMBER_MAX_LENGTH),
    description: z
      .string()
      .max(JOURNAL_DESCRIPTION_MAX_LENGTH, { error: EJournalIssueCode.EntryTextTooLong }),
    currencyCode: z.string(),
    template: codedRefSchema.nullable(),
    inputMode: z.enum(EJournalEntryInputMode),
    lines: z.array(entryLineFormSchema),
    /** The rows of "Cặp Nợ Có"; only those of the way chosen are sent. */
    pairs: z.array(entryPairFormSchema),
    /**
     * Of an entry in the books: its lines whose cash flow someone split or put under another
     * indicator. The form says nothing of them, and changes the indicator of no line: "Sửa chỉ
     * tiêu" does (UC 4.14). `null` before the entry is posted: they are chosen on the form.
     */
    chosenCashFlowLineIds: z.array(z.string()).nullable(),
    /**
     * Of a draft made of a catch-up file: a due date left empty is worked out as the draft is posted,
     * from the posting date and not from the document date, so the form fills none in (UC 4.17).
     */
    isDueDateSetOnPosting: z.boolean(),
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
        if (isAmountTooLong(pair.amount)) {
          refuse(['pairs', index, 'amount'], EJournalIssueCode.LineAmountTooLong);
        }
        if (isLineTextTooLong(pair.description)) {
          refuse(['pairs', index, 'description'], EJournalIssueCode.LineTextTooLong);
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
      (['debit', 'credit'] as const).forEach((side) => {
        if (isAmountTooLong(line[side])) {
          refuse(['lines', index, side], EJournalIssueCode.LineAmountTooLong);
        }
      });
      if (line.foreignAmount !== null && !FOREIGN_AMOUNT_PATTERN.test(line.foreignAmount)) {
        refuse(['lines', index, 'foreignAmount'], EJournalIssueCode.LineForeignAmountTooLong);
      }
      if (isUnreadableDay(line.dueDate)) refuse(['lines', index, 'dueDate'], DATE_INVALID_KEY);
      if (isLineTextTooLong(line.description)) {
        refuse(['lines', index, 'description'], EJournalIssueCode.LineTextTooLong);
      }
    });
  });

export type TEntryFormValues = z.infer<typeof entryFormSchema>;

/** UC 4.2 bước 2: dated today, in dong, with two empty rows. */
export const getNewEntryFormValues = (today = getVnTodayIso()): TEntryFormValues => ({
  postingDate: today,
  documentDate: today,
  documentTypeId: '',
  savedType: null,
  isTypeStopped: false,
  documentNumberSource: EDocumentNumberSource.System,
  documentNumber: '',
  description: '',
  currencyCode: ACCOUNTING_CURRENCY,
  template: null,
  inputMode: EJournalEntryInputMode.Line,
  lines: Array.from({ length: JOURNAL_LINES_MIN }, () => ({ ...EMPTY_ENTRY_LINE })),
  pairs: Array.from({ length: NEW_PAIR_ROWS }, () => ({ ...EMPTY_ENTRY_PAIR })),
  chosenCashFlowLineIds: null,
  isDueDateSetOnPosting: false,
});
