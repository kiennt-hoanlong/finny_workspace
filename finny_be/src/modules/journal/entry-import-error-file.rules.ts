import {
  EEntryImportColumn,
  ENTRY_IMPORT_TEMPLATE_COLUMNS,
  IEntryImportErrorFile,
  IEntryImportErrorRow,
  IEntryImportSkippedDocument,
} from '@finny/shared';
import { IReadCell } from './entry-import-cells';
import { IEntryImportRow } from './entry-import-file.rules';

type TErrorCell = IEntryImportErrorRow['cells'][number];

/** Excel keeps this many digits of a number: a longer one stays the text it is. */
const EXCEL_DIGITS = 15;

const toAmountCell = ({ text, value }: IReadCell): TErrorCell =>
  value !== null && value.replace('.', '').length <= EXCEL_DIGITS ? Number(value) : text;

/** What a row has in a column of the template; empty text for an empty cell. */
const readCell = (row: IEntryImportRow, column: EEntryImportColumn): TErrorCell => {
  const C = EEntryImportColumn;
  switch (column) {
    case C.DocumentDate:
      return row.documentDate.text;
    case C.DocumentNumber:
      return row.documentNumber;
    case C.VoucherType:
      return row.voucherTypeName;
    case C.Description:
      return row.description;
    case C.MisaDebitAccount:
      return row.debit.misaAccountCode;
    case C.MisaCreditAccount:
      return row.credit.misaAccountCode;
    case C.DebitAccount:
      return row.debit.accountCode;
    case C.CreditAccount:
      return row.credit.accountCode;
    case C.Amount:
      return toAmountCell(row.amount);
    case C.DebitParty:
      return row.debit.partyCode;
    case C.CreditParty:
      return row.credit.partyCode;
    case C.DebitFundSource:
      return row.debit.fundSourceCode;
    case C.CreditFundSource:
      return row.credit.fundSourceCode;
    case C.Department:
      return row.departmentCode;
    case C.ExpenseItem:
      return row.expenseItemName;
    case C.Currency:
      return row.isCurrencyGiven ? row.currencyCode : '';
    case C.ForeignAmount:
      return toAmountCell(row.foreignAmount);
    case C.DueDate:
      return row.dueDate.text;
    case C.PostingDate:
      return row.postingDate.text;
  }
};

/**
 * "Tải tệp lỗi": every row of the documents left out, those nothing is wrong with too, as they are
 * in the file. A cell that shows an error is left empty: its sentence says what it had.
 */
export const composeErrorFile = (
  fileName: string,
  skipped: IEntryImportSkippedDocument[],
  rows: readonly IEntryImportRow[],
): IEntryImportErrorFile => {
  const skippedRowNos = new Set(skipped.flatMap(({ rowNos }) => rowNos));
  return {
    fileName,
    skipped,
    rows: rows
      .filter(({ rowNo }) => skippedRowNos.has(rowNo))
      .map((row) => ({
        rowNo: row.rowNo,
        cells: ENTRY_IMPORT_TEMPLATE_COLUMNS.map(({ column }) => {
          const cell = readCell(row, column);
          return cell === '' ? null : cell;
        }),
      })),
  };
};
