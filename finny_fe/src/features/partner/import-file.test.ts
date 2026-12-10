import {
  EPartnerImportColumn,
  PARTNER_IMPORT_MAX_BODY_BYTES,
  PARTNER_IMPORT_MAX_FILE_BYTES,
  PARTNER_IMPORT_MAX_ROWS,
} from '@finny/shared';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import writeXlsxFile from 'write-excel-file/browser';

import en from '@/i18n/locales/en/partner.json';
import vi from '@/i18n/locales/vi/partner.json';

import { readPartnerImportFile } from './import-file';

import type { Cell } from 'write-excel-file/browser';

import type { TPartnerImportHeaders } from './import-file';

const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

const headers: TPartnerImportHeaders = (key) => [vi.import.column[key], en.import.column[key]];

type TTestCell = string | number | null | Exclude<Cell, string | number | null | undefined>;

/**
 * A text cell holds what was typed; a number cell, a number. `null` is an empty cell; any other
 * cell (a date, a formula) is written as given.
 */
const toCell = (value: TTestCell): Cell => {
  if (typeof value === 'number') return { value, type: Number };
  if (value === null || typeof value === 'string')
    return { value: value ?? undefined, type: String };
  return value;
};

const toXlsx = async (rows: TTestCell[][], name = 'DanhBaDoiTac.xlsx') => {
  const blob = await writeXlsxFile(rows.map((row) => row.map(toCell))).toBlob();
  return new File([blob], name, { type: XLSX_TYPE });
};

const SHEET = 'xl/worksheets/sheet1.xml';

/** The file with the XML of its sheet changed, for what the writer above cannot write. */
const rewriteSheet = async (file: File, rewrite: (xml: string) => string): Promise<File> => {
  const files = unzipSync(new Uint8Array(await file.arrayBuffer()));
  const sheet = files[SHEET];
  if (!sheet) throw new Error(`${SHEET} is missing`);
  files[SHEET] = strToU8(rewrite(strFromU8(sheet)));
  return new File([zipSync(files)], file.name, { type: XLSX_TYPE });
};

const formula = (value: string): TTestCell => ({ value, type: 'Formula' });

const HEADER = ['Mã đối tác', 'Tên đối tác *', 'Loại đối tác *', 'Mã số thuế', 'Là nhà cung cấp'];

describe('readPartnerImportFile', () => {
  it('reads the rows under the header, numbered from it, empty rows counted but not sent', async () => {
    const file = await toXlsx([
      HEADER,
      [null, 'Công ty CP In Hoa Sen', 'Tổ chức', '0312345678', 'x'],
      [null, null, null, null, null],
      ['DT00128', null, 'Tổ chức', null, 'x'],
    ]);

    const result = await readPartnerImportFile(file, headers);

    expect(result).toEqual({
      problem: null,
      file: {
        fileName: 'DanhBaDoiTac.xlsx',
        rows: [
          {
            rowNumber: 1,
            cells: {
              name: 'Công ty CP In Hoa Sen',
              kind: 'Tổ chức',
              taxCode: '0312345678',
              isSupplier: 'x',
            },
          },
          { rowNumber: 3, cells: { code: 'DT00128', kind: 'Tổ chức', isSupplier: 'x' } },
        ],
      },
    });
  });

  it('keeps a number as the digits typed and trims the text', async () => {
    const file = await toXlsx([
      ['Tên đối tác', 'Loại đối tác', 'Mã số thuế', 'Số ngày được nợ phải trả'],
      ['  Nguyễn Văn Bình ', 'Cá nhân', '0101234567', 30],
    ]);

    const result = await readPartnerImportFile(file, headers);

    expect(result.file?.rows).toEqual([
      {
        rowNumber: 1,
        cells: {
          name: 'Nguyễn Văn Bình',
          kind: 'Cá nhân',
          taxCode: '0101234567',
          payableCreditDays: '30',
        },
      },
    ]);
  });

  it('finds the header under a title, in English, without accents or in another order', async () => {
    const file = await toXlsx([
      ['Danh bạ đối tác tháng 1'],
      [null],
      ['partner type', 'TEN DOI TAC', 'Tax code', 'Ghi chú nội bộ'],
      ['Organization', 'Minh An', '0101234567', 'not a column of the template'],
    ]);

    const result = await readPartnerImportFile(file, headers);

    expect(result.file?.rows).toEqual([
      { rowNumber: 1, cells: { kind: 'Organization', name: 'Minh An', taxCode: '0101234567' } },
    ]);
  });

  it('reads the first of two columns with the same header', async () => {
    const file = await toXlsx([
      ['Tên đối tác', 'Loại đối tác', 'Tên đối tác'],
      ['Minh An', 'Tổ chức', 'Tên khác'],
    ]);

    const result = await readPartnerImportFile(file, headers);

    expect(result.file?.rows[0]?.cells.name).toBe('Minh An');
  });

  it('refuses a file without a required column as not the template (2a)', async () => {
    const file = await toXlsx([
      ['Mã đối tác', 'Tên đối tác'],
      ['DT00125', 'Minh An'],
    ]);

    expect(await readPartnerImportFile(file, headers)).toEqual({
      file: null,
      problem: 'invalidTemplate',
    });
  });

  it('refuses a file that is not a workbook as not the template (2a)', async () => {
    const file = new File(['Tên đối tác,Loại đối tác'], 'DanhBa.xlsx', { type: XLSX_TYPE });

    expect(await readPartnerImportFile(file, headers)).toEqual({
      file: null,
      problem: 'invalidTemplate',
    });
  });

  it('refuses a template nobody filled in', async () => {
    const file = await toXlsx([HEADER, [null, null, null, null, null]]);

    expect(await readPartnerImportFile(file, headers)).toEqual({ file: null, problem: 'noRows' });
  });

  it(`refuses more than ${PARTNER_IMPORT_MAX_ROWS} rows (2b)`, async () => {
    const rows = Array.from({ length: PARTNER_IMPORT_MAX_ROWS + 1 }, (_, index) => [
      `Đối tác ${index + 1}`,
      'Tổ chức',
    ]);
    const file = await toXlsx([['Tên đối tác', 'Loại đối tác'], ...rows]);

    expect(await readPartnerImportFile(file, headers)).toEqual({
      file: null,
      problem: 'tooLarge',
    });
  });

  it(`takes exactly ${PARTNER_IMPORT_MAX_ROWS} rows`, async () => {
    const rows = Array.from({ length: PARTNER_IMPORT_MAX_ROWS }, (_, index) => [
      `Đối tác ${index + 1}`,
      'Tổ chức',
    ]);
    const file = await toXlsx([['Tên đối tác', 'Loại đối tác'], ...rows]);

    const result = await readPartnerImportFile(file, headers);

    expect(result.file?.rows).toHaveLength(PARTNER_IMPORT_MAX_ROWS);
  });

  it('refuses rows within the limits whose text is more than the server takes at once', async () => {
    // One text in every row: the file keeps it once, the rows sent repeat it, 3 bytes a letter.
    const name = 'ữ'.repeat(32_000);
    const count = Math.ceil(PARTNER_IMPORT_MAX_BODY_BYTES / new TextEncoder().encode(name).length);
    const rows = Array.from({ length: count }, () => [name, 'Tổ chức']);
    const file = await toXlsx([['Tên đối tác', 'Loại đối tác'], ...rows]);

    expect(file.size).toBeLessThan(PARTNER_IMPORT_MAX_FILE_BYTES);
    expect(count).toBeLessThan(PARTNER_IMPORT_MAX_ROWS);
    expect(await readPartnerImportFile(file, headers)).toEqual({
      file: null,
      problem: 'bodyTooLarge',
    });
  });

  it('reads a file of exactly 5 MB instead of refusing it as too large', async () => {
    const file = new File([new Uint8Array(PARTNER_IMPORT_MAX_FILE_BYTES)], 'DanhBa.xlsx', {
      type: XLSX_TYPE,
    });

    expect(await readPartnerImportFile(file, headers)).toEqual({
      file: null,
      problem: 'invalidTemplate',
    });
  });

  it('refuses a file over 5 MB without reading it (2b)', async () => {
    const file = new File([new Uint8Array(PARTNER_IMPORT_MAX_FILE_BYTES + 1)], 'DanhBa.xlsx', {
      type: XLSX_TYPE,
    });

    expect(await readPartnerImportFile(file, headers)).toEqual({
      file: null,
      problem: 'tooLarge',
    });
  });
});

describe('readPartnerImportFile, on cells Excel changed', () => {
  it('refuses a tax code kept as a number, naming its cell: its leading zero is gone', async () => {
    const file = await toXlsx([HEADER, [null, 'Minh An', 'Tổ chức', 101234567, 'x']]);

    expect(await readPartnerImportFile(file, headers)).toEqual({
      file: null,
      problem: 'numberCell',
      column: EPartnerImportColumn.TaxCode,
      cell: 'D2',
    });
  });

  it('names the cell by the row Excel shows, under a title', async () => {
    const file = await toXlsx([
      ['Danh bạ đối tác tháng 1'],
      ['Tên đối tác', 'Loại đối tác', 'Mã đối tác'],
      ['Minh An', 'Tổ chức', 'DT00125'],
      ['Hoa Sen', 'Tổ chức', 125],
    ]);

    expect(await readPartnerImportFile(file, headers)).toMatchObject({
      problem: 'numberCell',
      column: EPartnerImportColumn.Code,
      cell: 'C4',
    });
  });

  it('refuses a date in a column of digits, as Excel makes a phone number typed 1-2', async () => {
    const date = { value: new Date('2027-02-01T00:00:00Z'), type: Date, format: 'dd/mm/yyyy' };
    const file = await toXlsx([
      ['Tên đối tác', 'Loại đối tác', 'Điện thoại'],
      ['Minh An', 'Tổ chức', date],
    ]);

    expect(await readPartnerImportFile(file, headers)).toMatchObject({
      problem: 'numberCell',
      column: EPartnerImportColumn.Phone,
      cell: 'C2',
    });
  });

  it('refuses a number too large for the date it is shown as (#####)', async () => {
    const file = await toXlsx([
      ['Tên đối tác', 'Loại đối tác', 'Ghi chú'],
      ['Minh An', 'Tổ chức', { value: 1e10, type: Number, format: 'dd/mm/yyyy' }],
    ]);

    expect(await readPartnerImportFile(file, headers)).toMatchObject({
      problem: 'numberCell',
      column: EPartnerImportColumn.Note,
      cell: 'C2',
    });
  });

  it('refuses a formula saved without its value, naming its cell', async () => {
    const file = await toXlsx([
      ['Tên đối tác', 'Loại đối tác'],
      [formula('CONCATENATE("Minh"," An")'), 'Tổ chức'],
    ]);

    expect(await readPartnerImportFile(file, headers)).toEqual({
      file: null,
      problem: 'formulaCell',
      cell: 'A2',
    });
  });

  it('refuses a formula that ends in an error, as a VLOOKUP that found nothing', async () => {
    const written = await toXlsx([
      ['Tên đối tác', 'Loại đối tác'],
      ['Minh An', formula('VLOOKUP(A2,X:Y,2,0)')],
    ]);
    const file = await rewriteSheet(written, (xml) =>
      xml.replace(
        /<c r="B2"[^>]*>.*?<\/c>/,
        '<c r="B2" t="e"><f>VLOOKUP(A2,X:Y,2,0)</f><v>#N/A</v></c>',
      ),
    );

    expect(await readPartnerImportFile(file, headers)).toEqual({
      file: null,
      problem: 'errorCell',
      cell: 'B2',
      error: '#N/A',
    });
  });

  it('refuses an error pasted as a value, where no formula is left to correct', async () => {
    const written = await toXlsx([
      ['Mã đối tác', 'Tên đối tác', 'Loại đối tác'],
      ['DT00001', 'Minh An', 'Tổ chức'],
    ]);
    const file = await rewriteSheet(written, (xml) =>
      xml.replace(/<c r="A2"[^>]*>.*?<\/c>/, '<c r="A2" s="2" t="e"><v>#REF!</v></c>'),
    );

    expect(await readPartnerImportFile(file, headers)).toEqual({
      file: null,
      problem: 'errorCell',
      cell: 'A2',
      error: '#REF!',
    });
  });

  it('refuses a formula saved with an empty value, as some programs other than Excel write it', async () => {
    const written = await toXlsx([
      ['Mã đối tác', 'Tên đối tác', 'Loại đối tác'],
      ['DT00001', 'Minh An', 'Tổ chức'],
      ['DT00002', 'Hoa Sen', 'Tổ chức'],
    ]);
    const file = await rewriteSheet(written, (xml) =>
      xml
        .replace(/<c r="A2"[^>]*>.*?<\/c>/, '<c r="A2"><f>VLOOKUP(B2,Misa!A:B,2,0)</f><v></v></c>')
        .replace(/<c r="A3"[^>]*>.*?<\/c>/, '<c r="A3"><f>VLOOKUP(B3,Misa!A:B,2,0)</f><v/></c>'),
    );

    expect(await readPartnerImportFile(file, headers)).toEqual({
      file: null,
      problem: 'formulaCell',
      cell: 'A2',
    });
  });

  it('reads the value a formula was saved with, an empty text included', async () => {
    const written = await toXlsx([
      ['Mã đối tác', 'Tên đối tác', 'Loại đối tác'],
      ['DT00001', 'Minh', 'Tổ chức'],
      ['DT00002', 'Hoa', 'Tổ chức'],
      ['DT00003', 'Sen', 'Tổ chức'],
    ]);
    const file = await rewriteSheet(written, (xml) =>
      xml
        .replace(
          /<c r="B2"[^>]*>.*?<\/c>/,
          '<c r="B2" t="str"><f>"Minh"&amp;" An"</f><v>Minh An</v></c>',
        )
        .replace(
          /<c r="A3"[^>]*>.*?<\/c>/,
          '<c r="A3" t="str"><f>IF(C3="Tổ chức","",C3)</f><v></v></c>',
        )
        .replace(
          /<c r="B3"[^>]*>.*?<\/c>/,
          '<c r="B3" t="str"><f t="shared" ref="B3:B4" si="0">"Công ty "&amp;C3</f><v>Công ty Hoa</v></c>',
        )
        .replace(
          /<c r="B4"[^>]*>.*?<\/c>/,
          '<c r="B4" t="str"><f t="shared" si="0"/><v>Công ty Sen</v></c>',
        ),
    );

    expect(await readPartnerImportFile(file, headers)).toEqual({
      problem: null,
      file: {
        fileName: 'DanhBaDoiTac.xlsx',
        rows: [
          { rowNumber: 1, cells: { code: 'DT00001', name: 'Minh An', kind: 'Tổ chức' } },
          { rowNumber: 2, cells: { name: 'Công ty Hoa', kind: 'Tổ chức' } },
          { rowNumber: 3, cells: { code: 'DT00003', name: 'Công ty Sen', kind: 'Tổ chức' } },
        ],
      },
    });
  });

  it('names the first such cell in the order of the sheet, whatever is wrong with it', async () => {
    const written = await toXlsx([
      ['Mã đối tác', 'Tên đối tác', 'Loại đối tác'],
      ['DT00001', formula('CONCATENATE("Minh"," An")'), 'Tổ chức'],
      ['DT00002', 'Hoa Sen', 'Tổ chức'],
    ]);
    const file = await rewriteSheet(written, (xml) =>
      xml.replace(/<c r="C3"[^>]*>.*?<\/c>/, '<c r="C3" t="e"><v>#N/A</v></c>'),
    );

    expect(await readPartnerImportFile(file, headers)).toMatchObject({
      problem: 'formulaCell',
      cell: 'B2',
    });
  });

  it('names a formula without its value even when nothing else was typed in the template', async () => {
    const file = await toXlsx([
      ['Tên đối tác', 'Loại đối tác'],
      [formula('DuLieu!B2'), formula('DuLieu!C2')],
    ]);

    expect(await readPartnerImportFile(file, headers)).toEqual({
      file: null,
      problem: 'formulaCell',
      cell: 'A2',
    });
  });

  it('asks for the file again when the browser no longer reads it, as once it was saved again', async () => {
    const file = await toXlsx([HEADER, [null, 'Minh An', 'Tổ chức', null, null]]);
    Object.defineProperty(file, 'arrayBuffer', {
      value: () =>
        Promise.reject(new DOMException('The file could not be read', 'NotReadableError')),
    });

    expect(await readPartnerImportFile(file, headers)).toEqual({
      file: null,
      problem: 'fileChanged',
    });
  });

  it('reads a file whose formulas without a value are outside the template', async () => {
    const file = await toXlsx([
      ['Danh bạ đối tác', null, formula('TODAY()')],
      ['Tên đối tác', 'Loại đối tác', 'Cột riêng'],
      ['Minh An', 'Tổ chức', formula('LEN(A3)')],
    ]);

    const result = await readPartnerImportFile(file, headers);

    expect(result.problem).toBeNull();
    expect(result.file?.rows).toEqual([
      { rowNumber: 1, cells: { name: 'Minh An', kind: 'Tổ chức' } },
    ]);
  });
});
