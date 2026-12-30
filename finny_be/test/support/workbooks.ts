import { crc32, deflateRawSync } from 'node:zlib';
import writeXlsxFile, { Cell } from 'write-excel-file/node';

/** A one-sheet workbook with these rows, as Excel would save it. */
export const composeWorkbook = (rows: Cell[][], sheet = 'Sheet1'): Promise<Buffer> =>
  writeXlsxFile([{ data: rows, sheet }]).toBuffer();

const uint16 = (value: number): Buffer => {
  const bytes = Buffer.alloc(2);
  bytes.writeUInt16LE(value);
  return bytes;
};

const uint32 = (value: number): Buffer => {
  const bytes = Buffer.alloc(4);
  bytes.writeUInt32LE(value);
  return bytes;
};

const uint64 = (value: number): Buffer => {
  const bytes = Buffer.alloc(8);
  bytes.writeBigUInt64LE(BigInt(value));
  return bytes;
};

interface IPacking {
  isStored?: boolean;
  /** The sizes of a part are after it, in 8 bytes each: Apache POI writes a file as it goes. */
  isStreamed?: boolean;
}

const composeZip = (
  parts: Readonly<Record<string, string>>,
  { isStored = false, isStreamed = false }: IPacking,
): Buffer => {
  const bodies: Buffer[] = [];
  const entries: Buffer[] = [];
  let offset = 0;
  Object.entries(parts).forEach(([name, text]) => {
    const nameBytes = Buffer.from(name);
    const raw = Buffer.from(text);
    const packed = isStored ? raw : deflateRawSync(raw, { level: 9 });
    const headWith = (sizes: number[]): Buffer =>
      Buffer.concat([
        ...[20, isStreamed ? 8 : 0, isStored ? 0 : 8, 0, 0x21].map(uint16),
        ...sizes.map(uint32),
        ...[nameBytes.length, 0].map(uint16),
      ]);
    const sizes = [crc32(raw), packed.length, raw.length];
    const sizesAfter = [
      ...[0x08074b50, crc32(raw)].map(uint32),
      ...[packed.length, raw.length].map(uint64),
    ];
    const body = Buffer.concat([
      uint32(0x04034b50),
      headWith(isStreamed ? [0, 0, 0] : sizes),
      nameBytes,
      packed,
      ...(isStreamed ? sizesAfter : []),
    ]);
    bodies.push(body);
    entries.push(
      Buffer.concat([
        uint32(0x02014b50),
        uint16(20),
        headWith(sizes),
        ...[0, 0, 0].map(uint16),
        ...[0, offset].map(uint32),
        nameBytes,
      ]),
    );
    offset += body.length;
  });
  const table = Buffer.concat(entries);
  return Buffer.concat([
    ...bodies,
    table,
    uint32(0x06054b50),
    ...[0, 0, entries.length, entries.length].map(uint16),
    ...[table.length, offset].map(uint32),
    uint16(0),
  ]);
};

const OFFICE = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PACKAGE = 'http://schemas.openxmlformats.org/package/2006';
const SHEETS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const SHEET_TYPES = 'application/vnd.openxmlformats-officedocument.spreadsheetml';

/** The parts of a chart moved to a sheet of its own, as Excel offers to. */
const CHART_SHEET = {
  relationship: `<Relationship Id="rId2" Type="${OFFICE}/chartsheet" Target="chartsheets/sheet1.xml"/>`,
  entry: '<sheet name="Biểu đồ" sheetId="2" r:id="rId2"/>',
  parts: { 'xl/chartsheets/sheet1.xml': `<chartsheet xmlns="${SHEETS}"/>` },
};

interface IRawWorkbookOptions extends IPacking {
  /** Excel on the web saves "workbook22" or another number. */
  workbookName?: string;
  hasChartSheet?: boolean;
}

/**
 * A workbook of one sheet out of its XML (`<row r="1">…`), for what no program would write: a cell
 * in the last column of a far row takes 1 KB of file and 2 GB once each empty cell before it is
 * filled in.
 */
export const composeRawWorkbook = (
  rowsXml: string,
  { workbookName = 'workbook', hasChartSheet = false, ...packing }: IRawWorkbookOptions = {},
): Buffer =>
  composeZip(
    {
      '[Content_Types].xml':
        `<Types xmlns="${PACKAGE}/content-types"><Default Extension="rels" ` +
        'ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        `<Override PartName="/xl/${workbookName}.xml" ContentType="${SHEET_TYPES}.sheet.main+xml"/>` +
        `<Override PartName="/xl/worksheets/sheet1.xml" ContentType="${SHEET_TYPES}.worksheet+xml"/>` +
        '</Types>',
      '_rels/.rels':
        `<Relationships xmlns="${PACKAGE}/relationships"><Relationship Id="rId1" ` +
        `Type="${OFFICE}/officeDocument" Target="xl/${workbookName}.xml"/></Relationships>`,
      [`xl/_rels/${workbookName}.xml.rels`]:
        `<Relationships xmlns="${PACKAGE}/relationships"><Relationship Id="rId1" ` +
        `Type="${OFFICE}/worksheet" Target="worksheets/sheet1.xml"/>` +
        `${hasChartSheet ? CHART_SHEET.relationship : ''}</Relationships>`,
      [`xl/${workbookName}.xml`]:
        `<workbook xmlns="${SHEETS}" xmlns:r="${OFFICE}"><sheets>` +
        `<sheet name="Sheet1" sheetId="1" r:id="rId1"/>${hasChartSheet ? CHART_SHEET.entry : ''}` +
        '</sheets></workbook>',
      'xl/worksheets/sheet1.xml': `<worksheet xmlns="${SHEETS}"><sheetData>${rowsXml}</sheetData></worksheet>`,
      ...(hasChartSheet ? CHART_SHEET.parts : {}),
    },
    packing,
  );

/** 1 KB of file, which takes 2 GB to lay out. */
export const SWELLING_WORKBOOK = composeRawWorkbook(
  '<row r="1"><c r="A1"><v>1</v></c></row><row r="20000"><c r="XFD20000"><v>1</v></c></row>',
);
