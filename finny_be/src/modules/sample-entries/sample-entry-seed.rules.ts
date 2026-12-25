/** One line of the BA's file `nap-san-nghiep-vu-mau.csv`, with the entry it is of. */
export interface ISeedSampleEntryLine {
  code: string;
  lineNo: number;
  debitCode: string;
  creditCode: string;
  description: string | null;
}

const CODE_COLUMN = 0;
const LINE_COLUMN = 4;
const DEBIT_COLUMN = 5;
const CREDIT_COLUMN = 6;
const DESCRIPTION_COLUMN = 8;

/** The lines under the header of the file, in its order; each names its entry. */
export const toSeedSampleEntryLines = ([, ...body]: string[][]): ISeedSampleEntryLine[] =>
  body.map((fields) => {
    const cell = (column: number): string => fields[column]?.trim() ?? '';
    const code = cell(CODE_COLUMN);
    const lineNo = Number(cell(LINE_COLUMN));
    const [debitCode, creditCode] = [cell(DEBIT_COLUMN), cell(CREDIT_COLUMN)];
    if (code === '' || !Number.isInteger(lineNo) || debitCode === '' || creditCode === '') {
      throw new Error(`${code} dòng ${cell(LINE_COLUMN)}: the file leaves out a cell of the line`);
    }
    return { code, lineNo, debitCode, creditCode, description: cell(DESCRIPTION_COLUMN) || null };
  });
