import {
  ACCOUNTING_CURRENCY,
  computeLineRate,
  EEntryImportMarkCode,
  EEntrySide,
  EExchangeRateType,
  EJournalEntryInputMode,
} from '@finny/shared';
import { EntryImportMarkCode, Prisma } from '@prisma/client';
import { IEntryImportEntry } from './entry-import-document.rules';
import { IEntryImportLine, IEntryImportLineMark } from './entry-import-line.rules';
import { IEntryImportCheckedRow } from './entry-import-row.rules';
import { composeContraTexts, totalOf } from './journal-entry-draft.rules';
import { IContraLine } from './journal-pairs.rules';

/** A mark kept with the draft: the others are read again from what the draft lacks. */
export interface IEntryImportKeptMark extends IEntryImportLineMark {
  code: EntryImportMarkCode;
}

/** The columns of a line that come from its row, whatever entry it ends up in. */
interface IRowColumns {
  accountId: string;
  debit: number;
  credit: number;
  partnerId: string | null;
  employeeId: string | null;
  departmentId: string | null;
  expenseItemId: string | null;
  fundSourceId: string | null;
  foreignAmount: string | null;
  lineExchangeRate: string | null;
  rateType: EExchangeRateType | null;
  description: string | null;
  dueDate: string | null;
  entryImportRow: number;
  misaAccountCode: string | null;
}

/** A line made from a side of a row, in its place in an entry. */
export interface IEntryImportDraftLine {
  accountCode: string;
  columns: IRowColumns & { lineNo: number; pairNo: number | null };
  marks: IEntryImportKeptMark[];
}

/** The last numbers in use in the entry the lines are added to. */
export interface IEntryImportLinePlace {
  lineNo: number;
  /** `null`: an entry typed line by line has no pairs. */
  pairNo: number | null;
}

const isKept = (mark: IEntryImportLineMark): mark is IEntryImportKeptMark =>
  mark.code in EntryImportMarkCode;

export const keepMarks = (marks: readonly IEntryImportLineMark[]): IEntryImportKeptMark[] =>
  marks.filter(isKept);

/** 2p: until the accountant sets a currency the entry is in dong, and it may well not stay so. */
const CURRENCY_MARKS: readonly EEntryImportMarkCode[] = [
  EEntryImportMarkCode.CurrencyUnusable,
  EEntryImportMarkCode.CurrencyMissing,
  EEntryImportMarkCode.CurrencyIsDong,
];

/**
 * "Mỗi dòng của tệp sinh một cặp Nợ, Có": an entry in dong opens as pairs. The form of pairs has no
 * box for a foreign amount, and an entry with lines keeps its form: one in another currency, or that
 * may be put in one, opens line by line.
 */
export const findInputMode = ({
  currencyCode,
  marks,
  rows,
}: Pick<IEntryImportEntry, 'currencyCode' | 'marks' | 'rows'>): EJournalEntryInputMode => {
  const codes = [...marks, ...rows.flatMap(({ lines }) => lines.flatMap((line) => line.marks))];
  return currencyCode === ACCOUNTING_CURRENCY &&
    !codes.some(({ code }) => CURRENCY_MARKS.includes(code))
    ? EJournalEntryInputMode.Pair
    : EJournalEntryInputMode.Line;
};

/** 2r: a due date before the document of the entry is not filled in, and its line is marked. */
const fitDueDate = (
  { dueDate, marks }: IEntryImportLine,
  documentDate: string | null,
): Pick<IEntryImportLine, 'dueDate' | 'marks'> =>
  dueDate === null || documentDate === null || dueDate >= documentDate
    ? { dueDate, marks }
    : {
        dueDate: null,
        marks: [
          ...marks,
          {
            code: EEntryImportMarkCode.DueDateBeforeDocumentDate,
            params: { dueDate, documentDate },
          },
        ],
      };

const composeColumns = (
  { row }: IEntryImportCheckedRow,
  line: IEntryImportLine,
  dueDate: string | null,
): IRowColumns => {
  const dong = Number(row.amount.value);
  const isDebit = line.side === EEntrySide.Debit;
  const { foreignAmount } = line;
  return {
    accountId: line.account.id,
    debit: isDebit ? dong : 0,
    credit: isDebit ? 0 : dong,
    partnerId: line.partnerId,
    employeeId: line.employeeId,
    departmentId: line.departmentId,
    expenseItemId: line.expenseItemId,
    fundSourceId: line.fundSourceId,
    foreignAmount,
    lineExchangeRate: computeLineRate(foreignAmount, dong),
    rateType: foreignAmount === null ? null : EExchangeRateType.Actual,
    description: row.description === '' ? null : row.description,
    dueDate,
    entryImportRow: row.rowNo,
    misaAccountCode: line.misaAccountCode,
  };
};

/**
 * The lines the rows of an entry make, after those `last` stands for. `documentDate`: of the entry
 * they go into, which is another one when they are added to a draft.
 */
export const composeImportLines = (
  rows: readonly IEntryImportCheckedRow[],
  { documentDate, last }: { documentDate: string | null; last: IEntryImportLinePlace },
): IEntryImportDraftLine[] =>
  rows
    .flatMap((row, index) => row.lines.map((line) => ({ row, line, pair: index + 1 })))
    .map(({ row, line, pair }, index) => {
      const { dueDate, marks } = fitDueDate(line, documentDate);
      return {
        accountCode: line.account.code,
        columns: {
          ...composeColumns(row, line, dueDate),
          lineNo: last.lineNo + index + 1,
          pairNo: last.pairNo === null ? null : last.pairNo + pair,
        },
        marks: keepMarks(marks),
      };
    });

const toContraLine = ({ accountCode, columns }: IEntryImportDraftLine): IContraLine => ({
  accountCode,
  lineNo: columns.lineNo,
  pairNo: columns.pairNo,
  debit: columns.debit,
  credit: columns.credit,
});

/** An entry of its own: what its lines, and with them its columns, come to. */
export interface IEntryImportDraft {
  inputMode: EJournalEntryInputMode;
  totalAmount: Prisma.Decimal;
  lines: (IEntryImportDraftLine & { contraAccountText: string })[];
  /** Of the entry itself. */
  marks: IEntryImportKeptMark[];
}

export const composeImportDraft = (entry: IEntryImportEntry): IEntryImportDraft => {
  const inputMode = findInputMode(entry);
  const lines = composeImportLines(entry.rows, {
    documentDate: entry.documentDate,
    last: { lineNo: 0, pairNo: inputMode === EJournalEntryInputMode.Pair ? 0 : null },
  });
  const contraTexts = composeContraTexts(lines.map(toContraLine));
  return {
    inputMode,
    totalAmount: totalOf(lines.map(({ columns }) => columns)),
    lines: lines.map((line, index) => ({ ...line, contraAccountText: contraTexts[index] ?? '' })),
    marks: keepMarks(entry.marks),
  };
};

/** A line of a draft that is there, as its contra accounts are worked out again. */
export interface IEntryImportTargetLine extends IContraLine {
  id: string;
  contraAccountText: string;
}

/** What the rows of a file change in the draft that takes them. */
export interface IEntryImportMerge {
  totalAmount: Prisma.Decimal;
  added: IEntryImportDraft['lines'];
  /** The lines that were there whose contra accounts are others now. */
  changed: Pick<IEntryImportTargetLine, 'id' | 'contraAccountText'>[];
}

/** 2k, "Gộp vào bút toán Nháp đó": the rows go after the lines that are there, in the same form. */
export const composeImportMerge = (
  rows: readonly IEntryImportCheckedRow[],
  target: {
    documentDate: string | null;
    inputMode: EJournalEntryInputMode;
    lines: readonly IEntryImportTargetLine[];
  },
): IEntryImportMerge => {
  const isPaired = target.inputMode === EJournalEntryInputMode.Pair;
  const lastOf = (numbers: readonly (number | null)[]): number =>
    numbers.reduce<number>((max, value) => Math.max(max, value ?? 0), 0);
  const added = composeImportLines(rows, {
    documentDate: target.documentDate,
    last: {
      lineNo: lastOf(target.lines.map(({ lineNo }) => lineNo)),
      pairNo: isPaired ? lastOf(target.lines.map(({ pairNo }) => pairNo)) : null,
    },
  });
  const all: IContraLine[] = [...target.lines, ...added.map(toContraLine)];
  const contraTexts = composeContraTexts(all);
  return {
    totalAmount: totalOf(all),
    added: added.map((line, index) => ({
      ...line,
      contraAccountText: contraTexts[target.lines.length + index] ?? '',
    })),
    changed: target.lines.flatMap(({ id, contraAccountText: before }, index) => {
      const contraAccountText = contraTexts[index] ?? '';
      return contraAccountText === before ? [] : [{ id, contraAccountText }];
    }),
  };
};
