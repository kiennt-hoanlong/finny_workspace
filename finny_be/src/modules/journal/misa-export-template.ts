import { Cell } from 'write-excel-file/node';
import { IForeignShare } from './misa-export-pairs.rules';
import {
  dayCell,
  DONG_FORMAT,
  FOREIGN_FORMAT,
  numberCell,
  rateCell,
  textCell,
  typedTextCell,
} from './workbook-cells';

/** One debit against one credit, as MISA takes it: a row of the first sheet. */
export interface IMisaVoucherRow {
  postingDate: string;
  documentDate: string;
  /** The number on the paper, letter for letter: the accountant looks for it on MISA. */
  documentNumber: string;
  /** Of the voucher, then of the row. */
  entryDescription: string;
  description: string;
  debitAccountCode: string;
  creditAccountCode: string;
  /** In dong. */
  amount: number;
  /** Of the entry; the dong of one in dong. */
  currencyCode: string;
  foreign: IForeignShare | null;
  /** The partner or the employee of the line. */
  debitPartyCode: string | null;
  creditPartyCode: string | null;
}

export interface IMisaVoucherColumn {
  header: string;
  width: number;
  toCell: (row: IMisaVoucherRow) => Cell;
}

const codeCell = (code: string | null): Cell => (code === null ? null : textCell(code));

export const MISA_VOUCHER_SHEET_NAME = 'Chứng từ nghiệp vụ khác';

/**
 * The columns of MISA's import file of "Chứng từ nghiệp vụ khác", in its order and by its names; `(*)`
 * marks those MISA asks for. The one place that knows them: change them here, nothing else reads a
 * header or a position.
 *
 * These are the usual columns of that file, not copied from an official one: compare them with the
 * sample file the MISA of the company gives before the first real import (FIN-02 Bảng 4.18).
 */
export const MISA_VOUCHER_COLUMNS: readonly IMisaVoucherColumn[] = [
  { header: 'Ngày hạch toán (*)', width: 18, toCell: (row) => dayCell(row.postingDate) },
  { header: 'Ngày chứng từ (*)', width: 18, toCell: (row) => dayCell(row.documentDate) },
  { header: 'Số chứng từ (*)', width: 24, toCell: (row) => textCell(row.documentNumber) },
  { header: 'Diễn giải', width: 44, toCell: (row) => typedTextCell(row.entryDescription) },
  { header: 'Diễn giải (Hạch toán)', width: 44, toCell: (row) => typedTextCell(row.description) },
  { header: 'TK Nợ (*)', width: 12, toCell: (row) => textCell(row.debitAccountCode) },
  { header: 'TK Có (*)', width: 12, toCell: (row) => textCell(row.creditAccountCode) },
  { header: 'Số tiền', width: 20, toCell: (row) => numberCell(row.amount, DONG_FORMAT) },
  { header: 'Loại tiền', width: 10, toCell: (row) => textCell(row.currencyCode) },
  {
    header: 'Số tiền nguyên tệ',
    width: 20,
    toCell: ({ foreign }) => foreign && numberCell(foreign.amount.toNumber(), FOREIGN_FORMAT),
  },
  {
    header: 'Tỷ giá',
    width: 14,
    toCell: ({ foreign }) =>
      foreign?.exchangeRate ? rateCell(foreign.exchangeRate.toNumber()) : null,
  },
  { header: 'Đối tượng Nợ', width: 16, toCell: (row) => codeCell(row.debitPartyCode) },
  { header: 'Đối tượng Có', width: 16, toCell: (row) => codeCell(row.creditPartyCode) },
];
