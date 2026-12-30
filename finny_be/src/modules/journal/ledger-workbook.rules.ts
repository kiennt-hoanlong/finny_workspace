import {
  EBooksVersion,
  EEntrySide,
  ELedgerPartnerCode,
  IAccountLedger,
  IBalanceFigures,
  IBalanceRowFigures,
  ILedgerLine,
  ILedgerRange,
  IPartyBalances,
  ISidedAmount,
  ITrialBalance,
} from '@finny/shared';
import { Cell, Row, Sheet } from 'write-excel-file/node';
import { BUSINESS_TIME_ZONE } from '../../common/rules/calendar';
import {
  BOOKS_VERSION_WORDS,
  composeStandingWords,
  STANDING_HEADERS,
} from './misa-standing-words.rules';
import {
  dayCell,
  DONG_FORMAT,
  FOREIGN_FORMAT,
  headerCell,
  numberCell,
  rateCell,
  textCell,
} from './workbook-cells';

/**
 * The Excel files of the ledger and of the balance tables (QT-38): the rows, columns and figures of
 * the screen, in its words, under a head that says whose they are. In Vietnamese, the language the
 * books are kept in, whatever language the screen is read in.
 */
export type TLedgerSheet = Pick<Sheet<Buffer>, 'sheet' | 'columns' | 'data'>;

/** The head of a file: company, days, filters, who exported it and when (UC 4.7 bước 13). */
export interface ILedgerFileHead {
  companyName: string;
  /** Which books the figures are of ("Xem số liệu theo version"). */
  version: EBooksVersion;
  /** "Đối tác" and "DT00150 Công ty Sông Hồng": each filter that applied, by name. */
  filters: readonly { label: string; value: string }[];
  exportedBy: string;
  exportedAt: Date;
}

const HIDDEN_EMPLOYEES = 'Nhân viên (đã ẩn)';
/** Under the filters of a ledger they do not narrow (`includesHiddenPay`), as on the screen. */
const INCLUDES_HIDDEN_PAY = 'Gồm dòng lương đã ẩn của mọi nhân viên';
const TOTAL = 'Tổng cộng';

const boldNumberCell = (value: number, format: string): Cell => ({
  value,
  type: Number,
  format,
  fontWeight: 'bold',
});

/** `YYYY-MM-DD` as people read it. */
const formatDay = (day: string): string => day.split('-').toReversed().join('/');

const momentFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: BUSINESS_TIME_ZONE,
  dateStyle: 'short',
  timeStyle: 'short',
});

const composeHead = (
  title: string,
  { from, to }: ILedgerRange,
  head: ILedgerFileHead,
  notes: readonly string[] = [],
): Row[] => [
  [headerCell(title)],
  [headerCell('Pháp nhân'), textCell(head.companyName)],
  [headerCell('Khoảng thời gian'), textCell(`${formatDay(from)} đến ${formatDay(to)}`)],
  [headerCell('Version'), textCell(BOOKS_VERSION_WORDS[head.version])],
  ...head.filters.map(({ label, value }): Row => [headerCell(label), textCell(value)]),
  ...notes.map((note): Row => [textCell(note)]),
  [headerCell('Người xuất'), textCell(head.exportedBy)],
  [headerCell('Thời điểm xuất'), textCell(momentFormat.format(head.exportedAt).replace(', ', ' '))],
  [],
];

/** An amount of 0 is left blank, as on the screen. */
const amountCell = (value: number): Cell => (value === 0 ? null : numberCell(value, DONG_FORMAT));

const SIDE_LABELS: Readonly<Record<EEntrySide, string>> = {
  [EEntrySide.Debit]: 'Nợ',
  [EEntrySide.Credit]: 'Có',
};

/** "35.200.000 Có", still a number: the side is in the format of the cell. At 0 it has none. */
const balanceCell = (balance: ISidedAmount | null): Cell =>
  balance === null
    ? null
    : numberCell(
        balance.amount,
        balance.amount === 0 ? DONG_FORMAT : `${DONG_FORMAT} "${SIDE_LABELS[balance.side]}"`,
      );

const toForeignCells = ({ foreign }: ILedgerLine): Cell[] =>
  foreign === null
    ? [null, null, null]
    : [
        textCell(foreign.currencyCode),
        numberCell(Number(foreign.amount), FOREIGN_FORMAT),
        foreign.exchangeRate === null ? null : rateCell(Number(foreign.exchangeRate)),
      ];

/** "Trạng thái" and "Nhãn" of the entry, in the MISA version alone. */
const toStandingCells = ({ misa }: ILedgerLine): Cell[] =>
  misa === null ? [] : composeStandingWords(misa).map(textCell);

const LEDGER_HEADERS = [
  'Ngày hạch toán',
  'Số bút toán, số chứng từ',
  'Diễn giải',
  'Tài khoản đối ứng',
];
const FOREIGN_LINE_HEADERS = ['Loại tiền', 'Số tiền nguyên tệ', 'Tỷ giá'];
const LEDGER_AMOUNT_HEADERS = ['Nợ', 'Có'];
const BALANCE_HEADER = 'Số dư';
const LEDGER_WIDTHS = [18, 34, 48, 20];
const AMOUNT_WIDTH = 20;
const STANDING_WIDTHS = [14, 48];

const composeLedgerTitle = (
  { account, party, fundSource }: IAccountLedger,
  isNarrowed: boolean,
): string => {
  const narrowedTo = [party, fundSource].filter((ref) => ref !== null);
  if (narrowedTo.length > 0) {
    return [
      `Sổ chi tiết ${account.code}`,
      ...narrowedTo.map(({ code, name }) => `${code} ${name}`),
    ].join(' · ');
  }
  return `${isNarrowed ? 'Sổ chi tiết' : 'Sổ cái'} tài khoản ${account.code} · ${account.name}`;
};

/**
 * The text of a line as the screen shows it: by "Mã lúc ghi sổ", one posted under another code than
 * its partner has now says that code first (FIN-03 UC 4.10 bước 6).
 */
const describeLine = (
  { payrollMasked, description, partner }: ILedgerLine,
  partnerCode: ELedgerPartnerCode,
): string => {
  if (payrollMasked) {
    return HIDDEN_EMPLOYEES;
  }
  const text = description ?? '';
  const saysCode =
    partnerCode === ELedgerPartnerCode.Posted &&
    partner !== null &&
    partner.postedCode !== partner.code;
  return saysCode ? `${partner.postedCode} · ${text}` : text;
};

/** How the screen shows the ledger. */
interface ILedgerSheetView {
  /** A filter narrows it: "Sổ chi tiết". */
  isNarrowed: boolean;
  partnerCode: ELedgerPartnerCode;
}

/**
 * "Sổ cái", or "Sổ chi tiết" when a filter narrowed it: the lines `q` kept (UC 4.7 bước 13). One by
 * department, project or expense item only has movements (4a): no column and no row of a balance.
 */
export const composeLedgerSheet = (
  ledger: IAccountLedger,
  { isNarrowed, partnerCode }: ILedgerSheetView,
  head: ILedgerFileHead,
): TLedgerSheet => {
  const { account, range, lines, openingBalance, closingBalance } = ledger;
  const showsForeign = account.tracksForeignCurrency;
  const noForeign: Cell[] = showsForeign ? [null, null, null] : [];
  const showsStanding = head.version === EBooksVersion.Misa;
  const noStanding: Cell[] = showsStanding ? [null, null] : [];
  const { startsPeriod, endsPeriod, previousRange, to } = range;
  const openingLabel =
    startsPeriod || previousRange === null
      ? 'Số dư đầu kỳ'
      : `Số dư đến hết ${formatDay(previousRange.to)}`;
  const closingLabel = endsPeriod ? 'Số dư cuối kỳ' : `Số dư đến hết ${formatDay(to)}`;
  const showsBalance = openingBalance !== null;
  const amountHeaders = [...LEDGER_AMOUNT_HEADERS, ...(showsBalance ? [BALANCE_HEADER] : [])];
  const composeBalanceRow = (label: string, balance: ISidedAmount | null): Row[] =>
    balance === null
      ? []
      : [
          [
            null,
            null,
            headerCell(label),
            null,
            ...noForeign,
            null,
            null,
            balanceCell(balance),
            ...noStanding,
          ],
        ];
  return {
    sheet: `Sổ ${account.code}`,
    columns: [
      ...LEDGER_WIDTHS,
      ...noForeign.map(() => AMOUNT_WIDTH),
      ...amountHeaders.map(() => AMOUNT_WIDTH),
      ...(showsStanding ? STANDING_WIDTHS : []),
    ].map((width) => ({ width })),
    data: [
      ...composeHead(
        composeLedgerTitle(ledger, isNarrowed),
        range,
        head,
        ledger.includesHiddenPay ? [INCLUDES_HIDDEN_PAY] : [],
      ),
      [
        ...LEDGER_HEADERS,
        ...(showsForeign ? FOREIGN_LINE_HEADERS : []),
        ...amountHeaders,
        ...(showsStanding ? STANDING_HEADERS : []),
      ].map(headerCell),
      ...composeBalanceRow(openingLabel, openingBalance),
      ...lines.map((line): Row => [
        dayCell(line.postingDate),
        textCell(
          line.entry.documentNumber === null
            ? line.entry.entryNumber
            : `${line.entry.entryNumber} · ${line.entry.documentNumber}`,
        ),
        textCell(describeLine(line, partnerCode)),
        textCell(line.contraAccountText),
        ...(showsForeign ? toForeignCells(line) : []),
        amountCell(line.debit),
        amountCell(line.credit),
        ...(showsBalance ? [balanceCell(line.balance)] : []),
        ...toStandingCells(line),
      ]),
      [
        null,
        null,
        headerCell('Cộng phát sinh'),
        null,
        ...noForeign,
        boldNumberCell(ledger.totalDebit, DONG_FORMAT),
        boldNumberCell(ledger.totalCredit, DONG_FORMAT),
        ...(showsBalance ? [null] : []),
        ...noStanding,
      ],
      ...composeBalanceRow(closingLabel, closingBalance),
    ],
  };
};

const FIGURE_COLUMNS: readonly { name: keyof IBalanceFigures; header: string }[] = [
  { name: 'openingDebit', header: 'Dư Nợ đầu kỳ' },
  { name: 'openingCredit', header: 'Dư Có đầu kỳ' },
  { name: 'periodDebit', header: 'Phát sinh Nợ' },
  { name: 'periodCredit', header: 'Phát sinh Có' },
  { name: 'closingDebit', header: 'Dư Nợ cuối kỳ' },
  { name: 'closingCredit', header: 'Dư Có cuối kỳ' },
];

const toFigureCells = (
  row: IBalanceRowFigures,
  toCell: (value: number, format: string) => Cell,
): Cell[] => {
  const cellOf = (value: number, format: string): Cell =>
    value === 0 ? null : toCell(value, format);
  const { foreign } = row;
  return [
    ...FIGURE_COLUMNS.map(({ name }) => cellOf(row[name], DONG_FORMAT)),
    ...(foreign === null
      ? []
      : FIGURE_COLUMNS.map(({ name }) => cellOf(Number(foreign[name]), FOREIGN_FORMAT))),
  ];
};

interface IFigureTable {
  /** The two columns before the figures. */
  headers: readonly [string, string];
  rows: readonly { names: readonly [string, string]; figures: IBalanceRowFigures }[];
  total: IBalanceRowFigures;
  /** The currency of the figures added to those in dong. */
  currencyCode: string | undefined;
}

const composeFigureTable = (
  { headers, rows, total, currencyCode }: IFigureTable,
  head: readonly Row[],
): Pick<TLedgerSheet, 'columns' | 'data'> => {
  const figureHeaders = [
    ...FIGURE_COLUMNS.map(({ header }) => header),
    ...(total.foreign === null
      ? []
      : FIGURE_COLUMNS.map(({ header }) => `${header} (${currencyCode ?? ''})`)),
  ];
  return {
    columns: [{ width: 20 }, { width: 44 }, ...figureHeaders.map(() => ({ width: AMOUNT_WIDTH }))],
    data: [
      ...head,
      [...headers, ...figureHeaders].map(headerCell),
      ...rows.map(({ names, figures }): Row => [
        ...names.map(textCell),
        ...toFigureCells(figures, numberCell),
      ]),
      [headerCell(TOTAL), null, ...toFigureCells(total, boldNumberCell)],
    ],
  };
};

/** UC 4.8 bước 4: the rows of the table, those without a figure only when it shows them. */
export const composeTrialBalanceSheet = (
  { range, rows, total }: ITrialBalance,
  currencyCode: string | undefined,
  head: ILedgerFileHead,
): TLedgerSheet => ({
  sheet: 'Bảng cân đối số phát sinh',
  ...composeFigureTable(
    {
      headers: ['Tài khoản', 'Tên tài khoản'],
      rows: rows.map((row) => ({ names: [row.account.code, row.account.name], figures: row })),
      total,
      currencyCode,
    },
    composeHead('Bảng cân đối số phát sinh', range, head),
  ),
});

/** UC 4.8 bước 5: one row for each party, and the total of the account. */
export const composePartyBalancesSheet = (
  { account, range, rows, total }: IPartyBalances,
  currencyCode: string | undefined,
  head: ILedgerFileHead,
): TLedgerSheet => ({
  sheet: `Số dư ${account.code}`,
  ...composeFigureTable(
    {
      headers: ['Mã đối tượng', 'Đối tượng'],
      rows: rows.map((row) => ({
        names:
          row.party === null
            ? ['', row.payrollMasked ? HIDDEN_EMPLOYEES : 'Không có đối tượng']
            : [row.party.code, row.party.name],
        figures: row,
      })),
      total,
      currencyCode,
    },
    composeHead(`Số dư theo đối tượng · ${account.code} ${account.name}`, range, head),
  ),
});

/** `/` cannot be in the name of a file. */
const dayInName = (day: string): string => formatDay(day).replaceAll('/', '-');

const monthsInName = ({ from, to }: ILedgerRange): string => {
  const [first, last] = [dayInName(from).slice(3), dayInName(to).slice(3)];
  return first === last ? first : `${first} đến ${last}`;
};

/** The names of the three files, days and months with dashes. */
export const ledgerFileNames = {
  ledger: ({ account, range }: IAccountLedger, isNarrowed: boolean): string =>
    `${isNarrowed ? 'Sổ chi tiết' : 'Sổ cái'} ${account.code} (${dayInName(range.from)} đến ${dayInName(range.to)}).xlsx`,
  trialBalance: ({ range }: ITrialBalance): string =>
    `Bảng cân đối số phát sinh ${monthsInName(range)}.xlsx`,
  partyBalances: ({ account, range }: IPartyBalances): string =>
    `Số dư theo đối tượng ${account.code} ${monthsInName(range)}.xlsx`,
};
