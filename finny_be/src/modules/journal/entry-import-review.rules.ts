import {
  EEntryImportAskCode,
  ICodedRef,
  IEntryImportAccountAsk,
  IEntryImportAskRow,
  IEntryImportMatchedAccount,
  IEntryImportReview,
  IEntryImportSkippedDocument,
  IEntryImportUnusedValue,
  JOURNAL_AMOUNT_MAX_DIGITS,
  sumDong,
  TEntryImportMark,
} from '@finny/shared';
import { IEntryImportChoiceIndex } from './entry-import-account.rules';
import { IEntryImportLookupTable, sortLookupChoices } from './entry-import-choice.rules';
import { IEntryImportDocument, IEntryImportEntry } from './entry-import-document.rules';
import {
  composeDuplicatesKey,
  findImportDuplicates,
  IEntryImportMergeContext,
} from './entry-import-duplicate.rules';
import { IEntryImportCalendar, postingDayOf } from './entry-import-fault.rules';
import { IEntryImportCheckedRow, IEntryImportRowAsk } from './entry-import-row.rules';
import type { IPostingAccount } from './ledger-catalog.service';

/** What the page is told besides what the rows make: names, and the entries of the books. */
export interface IEntryImportReviewContext
  extends IEntryImportCalendar, IEntryImportMergeContext, IEntryImportLookupTable {
  /** The names of the old accounts, by code. */
  misaAccountNames: ReadonlyMap<string, string>;
}

/** The first and the last month of the posting days the company catches up on. */
export const findImportMonths = (
  documents: readonly IEntryImportDocument[],
  { range }: Pick<IEntryImportCalendar, 'range'>,
): Pick<IEntryImportReview, 'fromMonth' | 'toMonth'> => {
  const months = documents
    .flatMap(({ rows }) => rows.map(({ row }) => postingDayOf(row)))
    .filter((day) => day !== null)
    .filter((day) => range !== null && range.from <= day && day <= range.to)
    .map((day) => day.slice(0, 7))
    .sort();
  return { fromMonth: months[0] ?? null, toMonth: months.at(-1) ?? null };
};

/** An amount the total of a file can take in: whole dong, no longer than an entry has them. */
const DONG = new RegExp(`^\\d{1,${JOURNAL_AMOUNT_MAX_DIGITS}}$`);

/**
 * What the rows of the file add up to, for the accountant to compare its total with; `null` when one
 * of them has no amount to add.
 */
export const sumImportRows = (rows: readonly IEntryImportCheckedRow[]): number | null => {
  const amounts = rows.flatMap(({ row: { amount } }) =>
    amount.value !== null && DONG.test(amount.value) ? [Number(amount.value)] : [],
  );
  return amounts.length === rows.length ? Number(sumDong(amounts)) : null;
};

/** A document left out, with everything that keeps it out, row after row. */
export const toSkippedDocument = ({
  documentNumber,
  rows,
  faults,
  openAsks,
}: IEntryImportDocument): IEntryImportSkippedDocument => ({
  documentNumber,
  rowNos: rows.map(({ row }) => row.rowNo),
  faults: [...faults, ...openAsks].sort((a, b) => a.rowNo - b.rowNo),
  totalAmount: sumImportRows(rows),
});

/** The rows one choice answers together: those of an old account, or of an account of the file. */
const askKeyOf = (
  { code, accountCode }: IEntryImportRowAsk,
  rowNo: number,
  index: number,
): string => {
  const isAskedByRow = code === EEntryImportAskCode.SameAccount || accountCode === null;
  return JSON.stringify(isAskedByRow ? [code, rowNo, index] : [code, accountCode]);
};

const toRef = (account: IPostingAccount | null): ICodedRef | null =>
  account === null ? null : { id: account.id, code: account.code, name: account.name };

/** `shared`: the account of the line of the table, which most of its rows go to. */
const toAskRows = (
  { row }: IEntryImportCheckedRow,
  sides: readonly Pick<IEntryImportRowAsk['sides'][number], 'side' | 'account'>[],
  shared: IPostingAccount | null,
): IEntryImportAskRow[] =>
  sides.map(({ side, account }) => ({
    rowNo: row.rowNo,
    side,
    documentNumber: row.documentNumber === '' ? null : row.documentNumber,
    amount: Number(row.amount.value),
    account: account?.id === shared?.id ? null : toRef(account),
  }));

/** "Tài khoản trong tệp": the questions of the documents that can still go in, by what asks. */
const composeAsks = (
  documents: readonly IEntryImportDocument[],
  misaAccountNames: ReadonlyMap<string, string>,
): IEntryImportAccountAsk[] => {
  const asks = new Map<string, IEntryImportAccountAsk>();
  for (const row of documents.flatMap(({ rows }) => rows)) {
    for (const [index, ask] of row.asks.entries()) {
      const { code, accountCode, suggestedCode, account, sides, isAnswered } = ask;
      const key = askKeyOf(ask, row.row.rowNo, index);
      const found = asks.get(key);
      if (found !== undefined) {
        found.rows.push(...toAskRows(row, sides, account));
        found.isAnswered &&= isAnswered;
        continue;
      }
      const isMisaAccount = code === EEntryImportAskCode.MisaAccountUnmapped;
      asks.set(key, {
        code,
        accountCode,
        accountName: isMisaAccount ? (misaAccountNames.get(accountCode ?? '') ?? null) : null,
        suggestedCode,
        account: toRef(account),
        rows: toAskRows(row, sides, account),
        isAnswered,
      });
    }
  }
  return [...asks.values()];
};

/** The lines of "Tài khoản trong tệp" under the questions: the old accounts of the table, by number. */
const composeMatches = (
  documents: readonly IEntryImportDocument[],
  misaAccountNames: ReadonlyMap<string, string>,
): IEntryImportMatchedAccount[] => {
  const matches = new Map<string, IEntryImportMatchedAccount>();
  for (const row of documents.flatMap(({ rows }) => rows)) {
    for (const { misaAccountCode, account, side } of row.matches) {
      const { id, code, name } = account;
      const found = matches.get(misaAccountCode) ?? {
        misaAccountCode,
        accountName: misaAccountNames.get(misaAccountCode) ?? null,
        account: { id, code, name },
        rows: [],
      };
      found.rows.push(...toAskRows(row, [side], account));
      matches.set(misaAccountCode, found);
    }
  }
  return [...matches.values()].sort((a, b) => (a.misaAccountCode < b.misaAccountCode ? -1 : 1));
};

/** What is left out, a sentence for all the rows that say something in the same box. */
const composeUnusedValues = (
  documents: readonly IEntryImportDocument[],
): IEntryImportUnusedValue[] => {
  const values = new Map<string, IEntryImportUnusedValue>();
  for (const { row, unused } of documents.flatMap(({ rows }) => rows)) {
    for (const { column, accountCodes, value } of unused) {
      const key = JSON.stringify([column, accountCodes]);
      const found = values.get(key) ?? { column, accountCodes, rows: [] };
      found.rows.push({ rowNo: row.rowNo, value });
      values.set(key, found);
    }
  }
  return [...values.values()];
};

/** The marks of an entry, a sentence once: both sides of a row can lack the same thing. */
const composeMarks = ({ rowNo, marks, rows }: IEntryImportEntry): TEntryImportMark[] => {
  const ofRows = rows.flatMap(({ row, lines }) => {
    const said = lines
      .flatMap((line) => line.marks)
      .map(({ code, params }): [string, TEntryImportMark] => [
        JSON.stringify([code, params]),
        { rowNo: row.rowNo, code, params },
      ]);
    return [...new Map(said).values()];
  });
  return [...marks.map(({ code, params }) => ({ rowNo, code, params })), ...ofRows];
};

/** "Màn hình kiểm": all that the check of a file has to say, at once. */
export const composeEntryImportReview = (
  { id, fileName }: { id: string; fileName: string },
  documents: readonly IEntryImportDocument[],
  choices: IEntryImportChoiceIndex,
  context: IEntryImportReviewContext,
): IEntryImportReview => {
  const { range, misaAccountNames } = context;
  const taken = documents.filter(({ faults }) => faults.length === 0);
  const entries = taken.flatMap((document) => document.entries);
  const duplicates = findImportDuplicates(entries, context, choices);
  const merged = new Set(
    duplicates.filter(({ mergedInto }) => mergedInto !== null).map(({ rowNo }) => rowNo),
  );
  const ready = taken.filter(({ openAsks }) => openAsks.length === 0);
  return {
    id,
    fileName,
    ...findImportMonths(documents, { range }),
    rowCount: documents.reduce((sum, { rows }) => sum + rows.length, 0),
    documentCount: documents.length,
    entryCount: ready
      .flatMap((document) => document.entries)
      .filter(({ rowNo }) => !merged.has(rowNo)).length,
    asks: composeAsks(taken, misaAccountNames),
    matches: composeMatches(taken, misaAccountNames),
    duplicates,
    duplicatesKey: composeDuplicatesKey(documents, context.known),
    reminders: taken
      .flatMap(({ rows, reminders }) => [...rows.flatMap((row) => row.reminders), ...reminders])
      .sort((a, b) => a.rowNo - b.rowNo),
    unkeptChoices: sortLookupChoices(documents, context, choices).unkept,
    unusedValues: composeUnusedValues(taken),
    marks: entries.flatMap(composeMarks).sort((a, b) => a.rowNo - b.rowNo),
    skipped: documents.filter(({ faults }) => faults.length > 0).map(toSkippedDocument),
  };
};
