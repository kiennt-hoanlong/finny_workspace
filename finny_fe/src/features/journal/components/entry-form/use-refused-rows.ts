import {
  EJournalEntryInputMode,
  EJournalIssueCode,
  EJournalIssueSeverity,
  FOREIGN_AMOUNT_MAX_DIGITS,
  JOURNAL_AMOUNT_MAX_DIGITS,
  JOURNAL_LINE_DESCRIPTION_MAX_LENGTH,
} from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { DATE_INVALID_KEY } from '@/lib';

import { useJournalIssueText } from '../../issue-text';

import type { FieldErrors } from 'react-hook-form';

import type { TEntryFormValues } from '../../form-schemas';

/** The boxes the form checks in a row, in the order they are told. */
const LINE_BOXES = [
  'account',
  'debit',
  'credit',
  'foreignAmount',
  'dueDate',
  'description',
] as const;
const PAIR_BOXES = ['debitAccount', 'creditAccount', 'amount', 'description'] as const;

const AMOUNT_TOO_LONG = {
  code: EJournalIssueCode.LineAmountTooLong,
  params: { maxDigits: JOURNAL_AMOUNT_MAX_DIGITS },
};

/** The boxes with a limit: past it, the row is told as the server would tell it. */
const LIMIT_ISSUES = {
  debit: AMOUNT_TOO_LONG,
  credit: AMOUNT_TOO_LONG,
  amount: AMOUNT_TOO_LONG,
  foreignAmount: {
    code: EJournalIssueCode.LineForeignAmountTooLong,
    params: { maxDigits: FOREIGN_AMOUNT_MAX_DIGITS },
  },
  description: {
    code: EJournalIssueCode.LineTextTooLong,
    params: { maxLength: JOURNAL_LINE_DESCRIPTION_MAX_LENGTH },
  },
} as const;

const hasLimit = (box: string): box is keyof typeof LIMIT_ISSUES => box in LIMIT_ISSUES;

interface IRefusedBox {
  row: number;
  box: string;
  /** As the schema of the form gives it. */
  message: string;
}

const readRefusedBoxes = (
  errors: FieldErrors<TEntryFormValues>,
  { inputMode, lines, pairs }: TEntryFormValues,
): IRefusedBox[] => {
  const isPairMode = inputMode === EJournalEntryInputMode.Pair;
  const readRow = (row: number): { box: string; message: string | undefined }[] => {
    if (!isPairMode) {
      return LINE_BOXES.map((box) => ({ box, message: errors.lines?.[row]?.[box]?.message }));
    }
    const pair = errors.pairs?.[row];
    return [
      ...PAIR_BOXES.map((box) => ({ box, message: pair?.[box]?.message })),
      // Said once for the row, whichever side it is on.
      { box: 'dueDate', message: pair?.debit?.dueDate?.message ?? pair?.credit?.dueDate?.message },
    ];
  };
  return (isPairMode ? pairs : lines).flatMap((_values, row) =>
    readRow(row).flatMap(({ box, message }) => (message ? [{ row, box, message }] : [])),
  );
};

/** The rows the form itself refused to send, from 0, each with its sentence. */
export const useRefusedRows = (
  errors: FieldErrors<TEntryFormValues>,
  values: TEntryFormValues,
): { row: number; text: string | null }[] => {
  const { t } = useTranslation('journal');
  const describe = useJournalIssueText();
  const isPairMode = values.inputMode === EJournalEntryInputMode.Pair;

  const tell = ({ row, box, message }: IRefusedBox): string | null => {
    const lineNo = row + 1;
    if (hasLimit(box)) {
      const pairNo = isPairMode ? lineNo : undefined;
      const { Error: severity } = EJournalIssueSeverity;
      return describe({ ...LIMIT_ISSUES[box], severity, field: box, lineNo, pairNo });
    }
    if (message === DATE_INVALID_KEY) {
      const sentence = t(DATE_INVALID_KEY, { field: t('entryForm.lines.dueDate') });
      return t('entryForm.error.ofLine', { lineNo, sentence });
    }
    return t(message, { lineNo });
  };

  return readRefusedBoxes(errors, values).map((refused) => ({
    row: refused.row,
    text: tell(refused),
  }));
};
