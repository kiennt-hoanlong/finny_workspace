import { EDocumentNumberSource, EJournalAttachmentPurpose, JOURNAL_LINES_MIN } from '@finny/shared';

import { EMPTY_ENTRY_LINE, isBlankEntryLine } from '../../form-schemas';

import type { IJournalEntryInput, IJournalEntryLineInput } from '@finny/shared';

import type { TEntryFormValues, TEntryLineFormValues } from '../../form-schemas';
import type { IAttachmentFile } from '../pickers';

/** What the form does not hold itself: the number the system expects, the files uploaded. */
export interface IEntryInputExtras {
  expectedDocumentNumber: string | null;
  files: IAttachmentFile[];
}

/**
 * The rows something was typed in, moved up over the blank ones, so that the number of a row is
 * the `lineNo` the server answers with. Blank rows are added back at the end, up to two.
 */
export const compactEntryLines = (lines: TEntryLineFormValues[]): TEntryLineFormValues[] => {
  const filled = lines.filter((line) => !isBlankEntryLine(line));
  const missing = Math.max(0, JOURNAL_LINES_MIN - filled.length);
  return [...filled, ...Array.from({ length: missing }, () => ({ ...EMPTY_ENTRY_LINE }))];
};

/** For each `lineNo` of what is sent, from 1, the row of the form it is. */
export const getRowsOfLineNos = (lines: TEntryLineFormValues[]): number[] =>
  lines.flatMap((line, index) => (isBlankEntryLine(line) ? [] : [index]));

const toLineInput = (line: TEntryLineFormValues): IJournalEntryLineInput => ({
  ...(line.id ? { id: line.id } : {}),
  pairNo: null,
  accountId: line.account?.id ?? '',
  debit: line.debit ?? 0,
  credit: line.credit ?? 0,
  description: line.description.trim() || null,
  partnerId: line.partner?.id ?? null,
  employeeId: line.employee?.id ?? null,
  departmentId: line.department?.id ?? null,
  expenseItemId: line.expenseItem?.id ?? null,
  projectId: null,
  projectItemId: null,
  fundSourceId: line.fundSource?.id ?? null,
  dueDate: line.dueDate,
  foreignAmount: null,
  lineExchangeRate: null,
  rateType: null,
  rateOverrideReason: null,
});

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
    exchangeRate: String(values.exchangeRate ?? 1),
    templateId: values.template?.id ?? null,
    inputMode: values.inputMode,
    lines: values.lines.filter((line) => !isBlankEntryLine(line)).map(toLineInput),
    attachments: files.map(({ storedFileId }) => ({
      storedFileId,
      purpose: EJournalAttachmentPurpose.Evidence,
      fileCategory: null,
      note: null,
    })),
    cashFlowOverrides: [],
  };
};

/**
 * Whether the form holds enough for the server to say what saving would find: a posting date, and
 * two rows with their account at least.
 */
export const canPreviewEntry = ({
  postingDate,
  exchangeRate,
  lines,
}: TEntryFormValues): boolean => {
  const filled = lines.filter((line) => !isBlankEntryLine(line));
  const hasAccounts = filled.every((line) => line.account !== null);
  return (
    Boolean(postingDate) &&
    exchangeRate !== null &&
    filled.length >= JOURNAL_LINES_MIN &&
    hasAccounts
  );
};
