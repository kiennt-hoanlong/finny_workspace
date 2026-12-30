import {
  ACCOUNTING_CURRENCY,
  EEntryImportAskCode,
  EEntryImportFaultCode,
  EEntryImportMarkCode,
  EEntryImportReminderCode,
  ENTRY_IMPORT_MAX_ROWS_PER_ENTRY,
  takesForeignAmount,
  TEntryImportFault,
  TEntryImportParams,
  TEntryImportReminder,
} from '@finny/shared';
import { IEntryImportChoiceIndex } from './entry-import-account.rules';
import { findRowFaults, IEntryImportCalendar, postingDayOf } from './entry-import-fault.rules';
import { IEntryImportRow } from './entry-import-file.rules';
import { IEntryImportLine, IEntryImportLineMark } from './entry-import-line.rules';
import {
  checkImportRow,
  IEntryImportCheckedRow,
  IEntryImportRowAsk,
  IEntryImportRowCatalogues,
} from './entry-import-row.rules';
import { hasForeignAmount, isRevaluationEntry } from './journal-exchange-difference.rules';

export interface IEntryImportVoucherType {
  id: string;
  name: string;
}

/** Everything a file is checked against, read beforehand. */
export interface IEntryImportCatalogues extends IEntryImportCalendar, IEntryImportRowCatalogues {
  /** Those in use, by `voucherTypeKeyOf` their name. */
  voucherTypes: ReadonlyMap<string, IEntryImportVoucherType>;
}

/** Two names a reader takes for one: the accents of Vietnamese tell words apart, capitals do not. */
export const voucherTypeKeyOf = (name: string): string => name.toLocaleLowerCase('vi');

/** An entry the file makes: the rows of one number with the same type, dates and currency. */
export interface IEntryImportEntry {
  /** The first of its rows, which a sentence on the whole entry names. */
  rowNo: number;
  documentNumber: string | null;
  voucherType: IEntryImportVoucherType | null;
  documentDate: string;
  postingDate: string;
  currencyCode: string;
  /** "Diễn giải bút toán lấy từ dòng đầu". */
  description: string | null;
  rows: IEntryImportCheckedRow[];
  /** What the accountant completes on the entry itself (2m, 2p); its lines have their own. */
  marks: IEntryImportLineMark[];
}

/** The rows of one number, or one row without any: taken in whole or left out whole. */
export interface IEntryImportDocument {
  /** `null` too for one longer than a number may be. */
  documentNumber: string | null;
  rows: IEntryImportCheckedRow[];
  /** 2b, 2c, 2d, 2q: it is left out, whatever is chosen. */
  faults: TEntryImportFault[];
  /** 2j: it is left out unless an account is chosen. */
  openAsks: TEntryImportFault[];
  /** 2l. */
  reminders: TEntryImportReminder[];
  entries: IEntryImportEntry[];
}

/** Rows gathered by what they have in common, in the order of the file. */
const gatherBy = <TRow>(rows: readonly TRow[], keyOf: (row: TRow) => string): TRow[][] => {
  const groups = new Map<string, TRow[]>();
  for (const row of rows) {
    const key = keyOf(row);
    const group = groups.get(key);
    if (group === undefined) {
      groups.set(key, [row]);
    } else {
      group.push(row);
    }
  }
  return [...groups.values()];
};

/** 2m: a row without a number is a document of its own. No number starts with a space. */
const documentKeyOf = ({ documentNumber, rowNo }: IEntryImportRow): string =>
  documentNumber === '' ? ` ${rowNo}` : documentNumber;

const findVoucherType = (
  { voucherTypeName }: IEntryImportRow,
  { voucherTypes }: IEntryImportCatalogues,
): IEntryImportVoucherType | null => voucherTypes.get(voucherTypeKeyOf(voucherTypeName)) ?? null;

/** 2l: rows that differ in one of these are entries apart. Days that are none keep their text. */
const entryKeyOf = (row: IEntryImportRow): string =>
  JSON.stringify([
    voucherTypeKeyOf(row.voucherTypeName),
    row.documentDate.value ?? row.documentDate.text,
    postingDayOf(row) ?? row.postingDate.text,
    row.currencyCode,
  ]);

const orNull = (text: string): string | null => (text === '' ? null : text);

/** 2l: what an entry of a number differs in from the first one of it, a sentence each. */
const compareWithFirst = (first: IEntryImportRow, row: IEntryImportRow): TEntryImportReminder[] => {
  const { rowNo, documentNumber } = row;
  const differs = (
    code: EEntryImportReminderCode,
    value: string | null,
    firstValue: string | null,
  ): TEntryImportReminder[] =>
    value === firstValue
      ? []
      : [{ rowNo, code, params: { documentNumber, value, firstRowNo: first.rowNo, firstValue } }];
  const isSameType =
    voucherTypeKeyOf(first.voucherTypeName) === voucherTypeKeyOf(row.voucherTypeName);
  // Neither says a posting date: it is the document date, of which the sentence is there already.
  const isPostingDateGiven = first.postingDate.text !== '' || row.postingDate.text !== '';
  const { VoucherTypeDiffers, DocumentDateDiffers, PostingDateDiffers, CurrencyDiffers } =
    EEntryImportReminderCode;
  return [
    ...(isSameType
      ? []
      : differs(VoucherTypeDiffers, orNull(row.voucherTypeName), orNull(first.voucherTypeName))),
    ...differs(DocumentDateDiffers, row.documentDate.value, first.documentDate.value),
    ...(isPostingDateGiven
      ? differs(PostingDateDiffers, postingDayOf(row), postingDayOf(first))
      : []),
    ...differs(CurrencyDiffers, row.currencyCode, first.currencyCode),
  ];
};

/** What a 2j sentence quotes of the question left open. */
const askParams = ({ code, accountCode, sides }: IEntryImportRowAsk): TEntryImportParams => {
  if (code === EEntryImportAskCode.MisaAccountUnmapped) {
    return { misaAccountCode: accountCode };
  }
  return code === EEntryImportAskCode.MisaAccountMissing
    ? { side: sides[0]?.side ?? null }
    : { accountCode };
};

/** 2j. */
const findOpenAsks = ({ row: { rowNo }, asks }: IEntryImportCheckedRow): TEntryImportFault[] =>
  asks
    .filter(({ isAnswered }) => !isAnswered)
    .map((ask) => ({ rowNo, code: ask.code, params: askParams(ask) }));

/** The account in such a cell cannot be asked for: the file is corrected first. */
const CELL_FAULTS: readonly EEntryImportFaultCode[] = [
  EEntryImportFaultCode.CellInError,
  EEntryImportFaultCode.FormulaWithoutValue,
  EEntryImportFaultCode.MisaAccountTooLong,
];

const findRowsToCorrect = (faults: readonly TEntryImportFault[]): ReadonlySet<number> =>
  new Set(faults.filter(({ code }) => CELL_FAULTS.includes(code)).map(({ rowNo }) => rowNo));

/** Each row makes two lines, and an entry has its limit of them. */
const findSizeFaults = (rows: readonly IEntryImportRow[]): TEntryImportFault[] => {
  const [first] = rows;
  const max = ENTRY_IMPORT_MAX_ROWS_PER_ENTRY;
  return first === undefined || rows.length <= max
    ? []
    : [
        {
          rowNo: first.rowNo,
          code: EEntryImportFaultCode.TooManyRows,
          params: { rowCount: rows.length, max },
        },
      ];
};

const M = EEntryImportMarkCode;

/** 2m, and the currency of 2p, which the entry has one of. */
const findEntryMarks = (
  { documentNumber, voucherTypeName, currencyCode }: IEntryImportRow,
  voucherType: IEntryImportVoucherType | null,
  { currencies }: IEntryImportCatalogues,
): IEntryImportLineMark[] => {
  const marks: IEntryImportLineMark[] = [];
  if (documentNumber === '') {
    marks.push({ code: M.DocumentNumberMissing, params: {} });
  }
  if (voucherType === null) {
    marks.push(
      voucherTypeName === ''
        ? { code: M.VoucherTypeMissing, params: {} }
        : { code: M.VoucherTypeUnusable, params: { name: voucherTypeName } },
    );
  }
  if (currencyCode !== ACCOUNTING_CURRENCY && !currencies.has(currencyCode)) {
    marks.push({ code: M.CurrencyUnusable, params: { currencyCode } });
  }
  return marks;
};

/**
 * 2p: the lines that lack their foreign amount. Only a revaluation has lines without one, and only
 * the whole entry tells whether it is one: until every account of it is known, nothing is said.
 */
const markForeignAmounts = (
  rows: IEntryImportCheckedRow[],
  currencyCode: string,
): IEntryImportCheckedRow[] => {
  const lines = rows.flatMap((row) => row.lines);
  const isKnown = lines.length === 2 * rows.length;
  if (currencyCode === ACCOUNTING_CURRENCY || !isKnown || isRevaluationEntry(currencyCode, lines)) {
    return rows;
  }
  const markLine = (line: IEntryImportLine): IEntryImportLine => {
    const { account, foreignAmount, marks } = line;
    return !takesForeignAmount(account) || hasForeignAmount(foreignAmount)
      ? line
      : {
          ...line,
          marks: [
            ...marks,
            { code: M.ForeignAmountMissing, params: { accountCode: account.code, currencyCode } },
          ],
        };
  };
  return rows.map((row) => ({ ...row, lines: row.lines.map(markLine) }));
};

const composeEntry = (
  rows: IEntryImportCheckedRow[],
  catalogues: IEntryImportCatalogues,
): IEntryImportEntry[] => {
  const [first] = rows;
  const documentDate = first?.row.documentDate.value ?? null;
  const postingDate = first === undefined ? null : postingDayOf(first.row);
  // A document whose days are not read is left out before this.
  if (first === undefined || documentDate === null || postingDate === null) {
    return [];
  }
  const { row, currencyCode } = first;
  const voucherType = findVoucherType(row, catalogues);
  return [
    {
      rowNo: row.rowNo,
      documentNumber: orNull(row.documentNumber),
      voucherType,
      documentDate,
      postingDate,
      currencyCode,
      description: orNull(row.description),
      rows: markForeignAmounts(rows, currencyCode),
      marks: findEntryMarks(row, voucherType, catalogues),
    },
  ];
};

const checkDocument = (
  rows: IEntryImportCheckedRow[],
  catalogues: IEntryImportCatalogues,
): IEntryImportDocument => {
  const groups = gatherBy(rows, ({ row }) => entryKeyOf(row));
  const firstRows = groups.flatMap(([first]) => (first === undefined ? [] : [first.row]));
  const [firstRow, ...others] = firstRows;
  const faults = [
    ...rows.flatMap(({ row }) => findRowFaults(row, catalogues)),
    ...groups.flatMap((group) => findSizeFaults(group.map(({ row }) => row))),
  ].sort((a, b) => a.rowNo - b.rowNo);
  const isTooLong = faults.some(({ code }) => code === EEntryImportFaultCode.DocumentNumberTooLong);
  const isTaken = faults.length === 0;
  const toCorrect = findRowsToCorrect(faults);
  return {
    documentNumber: isTooLong ? null : orNull(firstRow?.documentNumber ?? ''),
    rows,
    faults,
    openAsks: rows.filter(({ row }) => !toCorrect.has(row.rowNo)).flatMap(findOpenAsks),
    reminders:
      isTaken && firstRow !== undefined
        ? others.flatMap((row) => compareWithFirst(firstRow, row))
        : [],
    entries: isTaken ? groups.flatMap((group) => composeEntry(group, catalogues)) : [],
  };
};

/**
 * "Gộp dòng của tệp thành bút toán": the documents of a file, in the order it names them, and the
 * entries each makes with the choices made so far.
 */
export const checkEntryImportRows = (
  rows: readonly IEntryImportRow[],
  catalogues: IEntryImportCatalogues,
  choices: IEntryImportChoiceIndex,
): IEntryImportDocument[] =>
  gatherBy(
    rows.map((row) => checkImportRow(row, catalogues, choices)),
    ({ row }) => documentKeyOf(row),
  ).map((document) => checkDocument(document, catalogues));
