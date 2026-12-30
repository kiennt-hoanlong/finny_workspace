import {
  EEntryImportAskCode,
  EEntryImportFaultCode,
  EEntryImportReminderCode,
  ENTRY_IMPORT_TEMPLATE_COLUMNS,
  JOURNAL_LINES_MAX,
} from '@finny/shared';

import { formatEntryImportMark, formatFindingParams, formatMonth } from '@/features/journal';
import { formatIsoAsVnDate, formatVnDecimal, formatVnNumber } from '@mindra-ui';

import { listOpenRows } from './account-lines';
import { formatRowNos } from './format';

import type {
  EEntryImportMergeRefusal,
  IEntryImportAskRow,
  IEntryImportDuplicate,
  IEntryImportDuplicateDraft,
  IEntryImportReview,
  IEntryImportSkippedDocument,
  IEntryImportUnkeptChoice,
  IEntryImportUnusedValue,
  TEntryImportFault,
  TEntryImportMark,
  TEntryImportReminder,
  TJournalIssueParam,
} from '@finny/shared';
import type { TFunction } from 'i18next';

import type { IAccountLine } from './account-lines';
import type { IRowSentence, ISkippedSentence } from './types';

/** `t` of `useTranslation('entryImport')`. */
type TTranslate = TFunction<'entryImport'>;

/** The words of a screen, and the company they are about. */
export interface ISentenceContext {
  t: TTranslate;
  company: string;
}

/** Both sides of a row may be wrong in the same way: that is said once. */
const dropRepeated = <T extends IRowSentence>(sentences: readonly T[]): T[] => [
  ...new Map(sentences.map((sentence) => [sentence.text, sentence])).values(),
];

/** Why a row keeps its document out of the import, the part after "bị bỏ qua: ". */
const composeReason = ({ code, params }: TEntryImportFault, t: TTranslate): string => {
  const quoted = formatFindingParams(params);
  // Whoever may not see what people are paid is not told the amount.
  const masked = params.value === null ? 'masked' : undefined;
  switch (code) {
    case EEntryImportFaultCode.CellInError:
      return t(`fault.${code}`, { ...quoted, context: quoted.error ? undefined : 'unnamed' });
    case EEntryImportFaultCode.MisaAccountMissing:
      return t(`fault.${code}`, { context: quoted.side });
    case EEntryImportFaultCode.ForeignAmountInvalid:
      return t(`fault.${code}`, { ...quoted, context: masked });
    case EEntryImportFaultCode.ForeignAmountTooManyDecimals:
      return t(`fault.${code}`, {
        value: formatVnDecimal(quoted.value ?? '', 0),
        // The spec writes this one in a word.
        decimals: params.decimals === 3 ? t('fault.three') : quoted.decimals,
        context: masked,
      });
    default:
      return t(`fault.${code}`, quoted);
  }
};

/** "Chứng từ PC00003 (dòng 3 của tệp) bị bỏ qua: …": the table of the spec, one row at a time. */
export const composeFaultSentence = (
  fault: TEntryImportFault,
  documentNumber: string | null,
  t: TTranslate,
): string => {
  const { rowNo, code, params } = fault;
  const place = {
    rowNo,
    documentNumber,
    context: documentNumber === null ? 'noNumber' : undefined,
  };
  return code === EEntryImportFaultCode.PeriodLocked
    ? t('skipped.periodLocked', { ...place, ...formatFindingParams(params) })
    : t('skipped.sentence', { ...place, reason: composeReason(fault, t) });
};

const isNumberTooLong = ({ code }: TEntryImportFault): boolean =>
  code === EEntryImportFaultCode.DocumentNumberTooLong;

/** The lines of "Chứng từ bị bỏ qua": one for each thing wrong with each row. */
export const composeSkippedSentences = (
  documents: readonly IEntryImportSkippedDocument[],
  t: TTranslate,
): ISkippedSentence[] =>
  dropRepeated(
    documents.flatMap(({ documentNumber, faults }) => {
      const unnumbered = faults.some(isNumberTooLong)
        ? t('skipped.numberTooLong')
        : t('skipped.noNumber');
      return faults.map((fault) => ({
        rowNo: fault.rowNo,
        documentNumber: documentNumber ?? unnumbered,
        text: composeFaultSentence(fault, documentNumber, t),
      }));
    }),
  );

/** "Dòng thiếu thông tin": what the drafts will lack, by row of the file. */
export const composeMarkSentences = (
  marks: readonly TEntryImportMark[],
  { t, company }: ISentenceContext,
): IRowSentence[] =>
  dropRepeated(
    marks.map((mark) => ({ rowNo: mark.rowNo, text: formatEntryImportMark(t, mark, company) })),
  );

/** 2i, 2l. */
const composeReminder = (
  { rowNo, code, params }: TEntryImportReminder,
  t: TTranslate,
): IRowSentence => {
  const isOfDays =
    code === EEntryImportReminderCode.DocumentDateDiffers ||
    code === EEntryImportReminderCode.PostingDateDiffers;
  const quote = (value: TJournalIssueParam | undefined): string => {
    if (typeof value !== 'string') return t('reminder.emptyCell');
    return isOfDays ? formatIsoAsVnDate(value) : value;
  };
  const sentence = t(`reminder.${code}`, {
    ...params,
    rowNo,
    value: quote(params.value),
    firstValue: quote(params.firstValue),
  });
  return { rowNo, text: t('row.sentence', { rowNo, sentence }) };
};

/** What the file says in a box the entry has no use for: it is left out, and the reader told. */
const composeUnusedSentences = (
  { column, accountCodes, rows }: IEntryImportUnusedValue,
  t: TTranslate,
): IRowSentence[] => {
  const header = ENTRY_IMPORT_TEMPLATE_COLUMNS.find((other) => other.column === column)?.header;
  const ofAccounts = accountCodes.length === 1 ? 'unused.byAccount' : 'unused.byAccounts';
  const key = accountCodes.length === 0 ? 'unused.inDong' : ofAccounts;
  return rows.map(({ rowNo, value }) => {
    const sentence = t(key, {
      column: header,
      value,
      accounts: accountCodes.join(', '),
    });
    return { rowNo, text: t('row.sentence', { rowNo, sentence }) };
  });
};

const composeRefusal = (
  { postingDate }: IEntryImportDuplicateDraft,
  refusal: EEntryImportMergeRefusal,
  t: TTranslate,
): string =>
  t(`duplicate.refusal.${refusal}`, {
    period: formatMonth(postingDate),
    max: formatVnNumber(JOURNAL_LINES_MAX, 0),
  });

/** 2k: a sentence for each entry that has the number already, the posted ones first. */
export const composeDuplicateSentences = (
  duplicate: IEntryImportDuplicate,
  { t, company }: ISentenceContext,
): string[] => {
  const { rowNo, documentNumber, voucherTypeName, year, postedEntryNumbers, drafts } = duplicate;
  const numberIn = (place: string): string =>
    t('duplicate.number', { documentNumber, voucherType: voucherTypeName, year, place });
  const posted = postedEntryNumbers.map((entryNumber) =>
    t('duplicate.posted', { number: numberIn(company), entryNumber }),
  );
  const drafted = drafts.map((draft) => {
    const { importFileName, refusal } = draft;
    const number = numberIn(
      importFileName === null
        ? t('duplicate.placeDraft', { company })
        : t('duplicate.placeImport', { fileName: importFileName }),
    );
    return refusal === null
      ? t('duplicate.draft', { number })
      : t('duplicate.refused', { number, reason: composeRefusal(draft, refusal, t) });
  });
  return [...posted, ...drafted].map((sentence) => t('row.sentence', { rowNo, sentence }));
};

/** Whether a draft can take the rows: the accountant is asked, and the rest is only told. */
export const isMergeOffered = ({ drafts }: IEntryImportDuplicate): boolean =>
  drafts.some(({ refusal }) => refusal === null);

/** "Chỉ nhắc": nothing here keeps a row out, by row of the file. */
export const composeReminderSentences = (
  {
    duplicates,
    reminders,
    unusedValues,
  }: Pick<IEntryImportReview, 'duplicates' | 'reminders' | 'unusedValues'>,
  context: ISentenceContext,
): IRowSentence[] => {
  const { t } = context;
  const ofDuplicates = duplicates
    .filter((duplicate) => !isMergeOffered(duplicate))
    .flatMap((duplicate) =>
      composeDuplicateSentences(duplicate, context).map((text) => ({
        rowNo: duplicate.rowNo,
        text,
      })),
    );
  return dropRepeated([
    ...ofDuplicates,
    ...reminders.map((reminder) => composeReminder(reminder, t)),
    ...unusedValues.flatMap((value) => composeUnusedSentences(value, t)),
  ]).sort((a, b) => a.rowNo - b.rowNo);
};

/** A question on many rows names this many of them, and counts the others. */
const ROWS_NAMED = 20;

/** "2–4, 7", or "2–21 và 12 dòng khác" of a long list. */
const nameRows = (t: TTranslate, rows: readonly Pick<IEntryImportAskRow, 'rowNo'>[]): string => {
  const rowNos = [...new Set(rows.map(({ rowNo }) => rowNo))];
  const named = formatRowNos(rowNos.slice(0, ROWS_NAMED));
  const left = rowNos.length - ROWS_NAMED;
  return left > 0 ? t('accounts.moreRows', { rows: named, total: formatVnNumber(left, 0) }) : named;
};

/** 2e, 2g, 2h: what the rows of a line of "Tài khoản trong tệp" still wait for. */
export const composeAskSentence = (line: IAccountLine, t: TTranslate): string | null => {
  const { ask, code, suggestedCode } = line;
  const rows = listOpenRows(line);
  if (ask === null || rows.length === 0) return null;
  const quoted = { accountCode: code, suggestedCode };
  const compose = (): string => {
    switch (ask) {
      case EEntryImportAskCode.MisaAccountMissing:
        return t(`ask.${ask}`, { context: rows[0]?.side });
      case EEntryImportAskCode.AccountUnusable:
        return t(`ask.${ask}`, { ...quoted, context: suggestedCode ? 'suggested' : undefined });
      default:
        return t(`ask.${ask}`, quoted);
    }
  };
  return t('row.sentence', { rowNo: nameRows(t, rows), sentence: compose() });
};

/** Why a choice is for this import alone, though "Lưu vào bảng tra" is ticked. */
export const composeUnkeptSentences = (
  choices: readonly IEntryImportUnkeptChoice[],
  t: TTranslate,
): string[] =>
  choices.map(({ reason, misaAccountCode, accountCode, companyName }) =>
    t(`unkept.${reason}`, { misaAccountCode, accountCode, companyName }),
  );
