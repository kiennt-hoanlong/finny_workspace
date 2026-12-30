import {
  EDocumentNumberSource,
  EJournalAttachmentPurpose,
  EJournalEntryInputMode,
  JOURNAL_LINES_MIN,
} from '@finny/shared';

import { readIsoDate } from '@mindra-ui';

import {
  EMPTY_ENTRY_LINE,
  EMPTY_ENTRY_PAIR,
  isBlankEntryLine,
  isBlankEntryPair,
} from '../../form-schemas';

import type {
  ICashFlowOverrideInput,
  IJournalEntryInput,
  IJournalEntryLineInput,
} from '@finny/shared';

import type {
  TCashFlowChoice,
  TEntryFormValues,
  TEntryLineFormValues,
  TEntryPairFormValues,
  TEntrySideFormValues,
} from '../../form-schemas';
import type { IJournalIssueLineSlot } from '../../issue-text';
import type { IAttachmentFile } from '../pickers';

/** What the form does not hold itself: the number the system expects, the files uploaded. */
export interface IEntryInputExtras {
  expectedDocumentNumber: string | null;
  files: IAttachmentFile[];
}

/** A pair is two lines: an entry needs one pair at least. */
export const JOURNAL_PAIRS_MIN = Math.ceil(JOURNAL_LINES_MIN / 2);

const isPairMode = (values: Pick<TEntryFormValues, 'inputMode'>): boolean =>
  values.inputMode === EJournalEntryInputMode.Pair;

/**
 * The rows something was typed in, moved up over the blank ones, so that the number of a row is
 * the `lineNo` the server answers with. Blank rows are added back at the end, up to two.
 */
export const compactEntryLines = (lines: TEntryLineFormValues[]): TEntryLineFormValues[] => {
  const filled = lines.filter((line) => !isBlankEntryLine(line));
  const missing = Math.max(0, JOURNAL_LINES_MIN - filled.length);
  return [...filled, ...Array.from({ length: missing }, () => ({ ...EMPTY_ENTRY_LINE }))];
};

/** The same for the rows of "Cặp Nợ Có", one of them at least. */
export const compactEntryPairs = (pairs: TEntryPairFormValues[]): TEntryPairFormValues[] => {
  const filled = pairs.filter((pair) => !isBlankEntryPair(pair));
  const missing = Math.max(0, JOURNAL_PAIRS_MIN - filled.length);
  return [...filled, ...Array.from({ length: missing }, () => ({ ...EMPTY_ENTRY_PAIR }))];
};

/** Where a line the server numbers sits on the form, and the account the sentences quote. */
export interface IEntryLineSlot extends IJournalIssueLineSlot {
  /** The side of a pair; `null` for a row of "Từng dòng". */
  side: 'debit' | 'credit' | null;
  /** Of a line already saved. */
  lineId?: string;
  cashFlowChoices: TCashFlowChoice[];
}

/** For each `lineNo` of what is sent, from 1, the row of the form it comes from. */
export const getEntryLineSlots = (
  values: Pick<TEntryFormValues, 'inputMode' | 'lines' | 'pairs'>,
): IEntryLineSlot[] =>
  isPairMode(values)
    ? values.pairs.flatMap((pair, row) =>
        isBlankEntryPair(pair)
          ? []
          : [
              {
                row,
                side: 'debit',
                lineId: pair.debitLineId,
                account: pair.debitAccount,
                cashFlowChoices: pair.debit.cashFlowChoices,
              },
              {
                row,
                side: 'credit',
                lineId: pair.creditLineId,
                account: pair.creditAccount,
                cashFlowChoices: pair.credit.cashFlowChoices,
              },
            ],
      )
    : values.lines.flatMap((line, row) => {
        const { id: lineId, account, cashFlowChoices } = line;
        return isBlankEntryLine(line)
          ? []
          : [{ row, side: null, lineId, account, cashFlowChoices }];
      });

const NO_FOREIGN_AMOUNT = { foreignAmount: null, rateType: null } as const;

const toSideInput = (side: TEntrySideFormValues) => ({
  partnerId: side.partner?.id ?? null,
  employeeId: side.employee?.id ?? null,
  departmentId: side.department?.id ?? null,
  expenseItemId: side.expenseItem?.id ?? null,
  projectId: side.project?.id ?? null,
  projectItemId: side.projectItem?.id ?? null,
  fundSourceId: side.fundSource?.id ?? null,
  dueDate: side.dueDate,
});

/** The two amounts are sent as typed: the server works the rate out of them, as the form does. */
const toLineInput = (line: TEntryLineFormValues): IJournalEntryLineInput => ({
  ...(line.id ? { id: line.id } : {}),
  pairNo: null,
  accountId: line.account?.id ?? '',
  debit: line.debit ?? 0,
  credit: line.credit ?? 0,
  description: line.description.trim() || null,
  ...toSideInput(line),
  foreignAmount: line.foreignAmount,
  rateType: line.rateType,
});

/** UC 4.2 bước 4: a pair goes as its debit line and its credit line, the same `pairNo`. */
const toPairInputs = (pair: TEntryPairFormValues, index: number): IJournalEntryLineInput[] => {
  const shared = { pairNo: index + 1, description: pair.description.trim() || null };
  const amount = pair.amount ?? 0;
  return [
    {
      ...(pair.debitLineId ? { id: pair.debitLineId } : {}),
      ...shared,
      accountId: pair.debitAccount?.id ?? '',
      debit: amount,
      credit: 0,
      ...toSideInput(pair.debit),
      ...NO_FOREIGN_AMOUNT,
    },
    {
      ...(pair.creditLineId ? { id: pair.creditLineId } : {}),
      ...shared,
      accountId: pair.creditAccount?.id ?? '',
      debit: 0,
      credit: amount,
      ...toSideInput(pair.credit),
      ...NO_FOREIGN_AMOUNT,
    },
  ];
};

const toLineInputs = (values: TEntryFormValues): IJournalEntryLineInput[] =>
  isPairMode(values)
    ? values.pairs.filter((pair) => !isBlankEntryPair(pair)).flatMap(toPairInputs)
    : values.lines.filter((line) => !isBlankEntryLine(line)).map(toLineInput);

/** Field 18: the indicators chosen by hand, under the numbers their lines are sent with. */
const toCashFlowOverrides = (values: TEntryFormValues): ICashFlowOverrideInput[] =>
  getEntryLineSlots(values).flatMap(({ cashFlowChoices }, index) =>
    cashFlowChoices.map(({ indicator, ...place }) => ({
      ...place,
      lineNo: index + 1,
      indicatorId: indicator.id,
    })),
  );

/** Bảng 4.2a and 4.2b as the routes take them. Blank rows are left out. */
export const toJournalEntryInput = (
  values: TEntryFormValues,
  { expectedDocumentNumber, files }: IEntryInputExtras,
): IJournalEntryInput => {
  const isTyped = values.documentNumberSource === EDocumentNumberSource.Manual;
  return {
    postingDate: values.postingDate ?? '',
    documentDate: values.documentDate,
    documentTypeId: values.documentTypeId || null,
    documentNumberSource: values.documentNumberSource,
    documentNumber: isTyped ? values.documentNumber.trim() || null : null,
    expectedDocumentNumber: isTyped ? null : expectedDocumentNumber,
    description: values.description.trim(),
    currencyCode: values.currencyCode,
    templateId: values.template?.id ?? null,
    inputMode: values.inputMode,
    lines: toLineInputs(values),
    attachments: files.map(({ storedFileId }) => ({
      storedFileId,
      purpose: EJournalAttachmentPurpose.Evidence,
      fileCategory: null,
      note: null,
    })),
    cashFlowOverrides: toCashFlowOverrides(values),
  };
};

const withRealDueDate = <TSide extends { dueDate: string | null }>(side: TSide): TSide => ({
  ...side,
  dueDate: readIsoDate(side.dueDate),
});

/**
 * The form as it is while it is filled in: a box whose text is no real day counts as empty. Never
 * for a save, which refuses such a text.
 */
export const dropUnreadableDays = (values: TEntryFormValues): TEntryFormValues => ({
  ...values,
  postingDate: readIsoDate(values.postingDate),
  documentDate: readIsoDate(values.documentDate),
  lines: values.lines.map(withRealDueDate),
  pairs: values.pairs.map((pair) => ({
    ...pair,
    debit: withRealDueDate(pair.debit),
    credit: withRealDueDate(pair.credit),
  })),
});

/**
 * Whether the form holds enough for the server to say what saving would find: a posting date, and
 * two lines with their account at least.
 */
export const canPreviewEntry = (values: TEntryFormValues): boolean => {
  const slots = getEntryLineSlots(values);
  return (
    readIsoDate(values.postingDate) !== null &&
    slots.length >= JOURNAL_LINES_MIN &&
    slots.every((slot) => slot.account !== null)
  );
};
