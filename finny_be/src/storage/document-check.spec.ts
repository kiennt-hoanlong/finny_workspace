import { crc32 } from 'node:zlib';
import { EApiErrorCode } from '@finny/shared';
import {
  BLANK_PDF,
  composeCompoundFile,
  composeWorkbookZip,
  composeXlsx,
  HEIC_HEAD,
  OPEN_PASSWORD_PDF,
  OWNER_PASSWORD_PDF,
  PIXEL_JPEG,
  PIXEL_PNG,
  PIXEL_WEBP,
} from '../../test/support/documents';
import { findDocumentRefusal } from './document-check';

const { UploadFileInvalid, UploadFileTypeNotAllowed } = EApiErrorCode;

const cut = (bytes: Buffer, count: number): Buffer => bytes.subarray(0, bytes.length - count);
const changed = (bytes: Buffer, at: number): Buffer => {
  const copy = Buffer.from(bytes);
  copy.writeUInt8(copy.readUInt8(at) ^ 0xff, at);
  return copy;
};
const again = (pdf: Buffer): Buffer =>
  Buffer.concat([pdf, Buffer.from(`% saved again\nstartxref\n${pdf.indexOf('xref\n')}\n%%EOF\n`)]);
const xrefPast = Buffer.from(
  BLANK_PDF.toString('latin1').replace(/startxref\n\d+/, 'startxref\n999999'),
  'latin1',
);

/** `count` chunks of `size` bytes of the kind given, in a PNG that is right otherwise. */
const pngOf = (name: string, count: number, size: number): Buffer => {
  const body = Buffer.concat([Buffer.from(name, 'latin1'), Buffer.alloc(size, 7)]);
  const chunk = Buffer.alloc(size + 12);
  chunk.writeUInt32BE(size, 0);
  body.copy(chunk, 4);
  chunk.writeUInt32BE(crc32(body), size + 8);
  const headEnd = 8 + 25;
  const chunks = Buffer.concat(Array.from({ length: count }, () => chunk));
  return Buffer.concat([PIXEL_PNG.subarray(0, headEnd), chunks, PIXEL_PNG.subarray(headEnd)]);
};

describe('findDocumentRefusal (FIN-02 mục 2.3 dòng 17)', () => {
  it.each([
    ['H26 a PDF', 'thong-bao.pdf', BLANK_PDF],
    ['H26 a JPG', 'anh.jpg', PIXEL_JPEG],
    ['H26 a JPEG', 'anh.jpeg', PIXEL_JPEG],
    ['H26 a PNG', 'anh.png', PIXEL_PNG],
    ['E63 the end in capitals', 'HOP-DONG.PDF', BLANK_PDF],
    ['E63 the end in capitals', 'anh.JPG', PIXEL_JPEG],
    ['E87 a PDF saved again and again', 'a.pdf', again(again(BLANK_PDF))],
    ['E87 empty lines after a PDF', 'a.pdf', Buffer.concat([BLANK_PDF, Buffer.from('\r\n \n')])],
    ['E87 what a phone adds to a JPG', 'a.jpg', Buffer.concat([PIXEL_JPEG, Buffer.alloc(99, 7)])],
    ['E87 bytes after a PNG', 'a.png', Buffer.concat([PIXEL_PNG, Buffer.alloc(9)])],
    ['E89 a PDF only its owner may change', 'a.pdf', OWNER_PASSWORD_PDF],
  ])('takes %s', async (_case, name, bytes) => {
    expect(await findDocumentRefusal(name, bytes)).toBeNull();
  });

  it('takes a PNG of 20 MB in many small pieces, as cameras and scanners write it', async () => {
    expect(await findDocumentRefusal('a.png', pngOf('IDAT', 20_000, 1_024))).toBeNull();
  });

  it('refuses a PNG of more pieces than any program writes: walking them holds the thread', async () => {
    expect(await findDocumentRefusal('a.png', pngOf('tEXt', 110_000, 0))).toBe(UploadFileInvalid);
  });

  it.each([
    ['R25 a Word file', 'bang-ke.docx', Buffer.from('PK')],
    ['R28 a name without an end', 'hop-dong', BLANK_PDF],
    ['R28 a name that ends with a dot', 'hop-dong.', BLANK_PDF],
    ['R30 a webp', 'anh.webp', PIXEL_WEBP],
    ['two ends, the last one counts', 'hop-dong.pdf.exe', BLANK_PDF],
  ])('names the type of %s', async (_case, name, bytes) => {
    expect(await findDocumentRefusal(name, bytes)).toBe(UploadFileTypeNotAllowed);
  });

  it.each([
    ['E64 a PDF named PNG', 'a.png', BLANK_PDF],
    ['a PNG named JPG', 'a.jpg', PIXEL_PNG],
    ['R26 text named PDF', 'a.pdf', Buffer.from('Biên bản')],
    ['R27 an empty PNG', 'a.png', Buffer.alloc(0)],
    ['R30 a photo of a phone named JPG', 'a.jpg', HEIC_HEAD],
    ['a webp named PNG', 'a.png', PIXEL_WEBP],
    ['R48 a PDF cut short', 'a.pdf', cut(BLANK_PDF, 8)],
    ['R49 the first line of a PDF', 'a.pdf', Buffer.from('%PDF-1.7\n')],
    ['R49 a table past the end of the PDF', 'a.pdf', xrefPast],
    ['R50 a JPG cut short', 'a.jpg', cut(PIXEL_JPEG, 2)],
    ['R50 a JPG without a frame', 'a.jpg', PIXEL_JPEG.subarray(0, 20)],
    ['R51 a PNG cut short', 'a.png', cut(PIXEL_PNG, 12)],
    ['R51 a PNG with a byte changed', 'a.png', changed(PIXEL_PNG, 45)],
    ['R54 a PDF that asks for a password', 'a.pdf', OPEN_PASSWORD_PDF],
  ])('refuses %s', async (_case, name, bytes) => {
    expect(await findDocumentRefusal(name, bytes)).toBe(UploadFileInvalid);
  });

  it('names the type of a workbook where only documents are taken', async () => {
    expect(await findDocumentRefusal('sao-ke.xlsx', await composeXlsx())).toBe(
      UploadFileTypeNotAllowed,
    );
  });
});

describe('findDocumentRefusal where a workbook is taken too (FIN-13 UC 4.13, "Tệp đính kèm")', () => {
  const xls = composeCompoundFile('Workbook');
  let xlsx: Buffer;

  beforeAll(async () => {
    xlsx = await composeXlsx();
  });

  const refusalOf = (name: string, bytes: Buffer) =>
    findDocumentRefusal(name, bytes, { takesWorkbooks: true });

  /** An XLSX whose table has `name` where the part of the workbook was. */
  const withPart = (name: string): Buffer => {
    const part = 'xl/workbook.xml';
    const at = xlsx.lastIndexOf(part);
    const bytes = Buffer.concat([
      xlsx.subarray(0, at),
      Buffer.from(name),
      xlsx.subarray(at + part.length),
    ]);
    bytes.writeUInt16LE(name.length, at - 18);
    return bytes;
  };

  const withComment = (): Buffer => {
    const bytes = Buffer.concat([xlsx, Buffer.from('MDR')]);
    bytes.writeUInt16LE(3, xlsx.length - 2);
    return bytes;
  };

  const stored = { isStored: true };

  /** An XLSX that counts the bytes of its first part in its table alone. */
  const withCountsInTable = (): Buffer => composeWorkbookZip('xlsx', stored).fill(0, 14, 26);

  /** An XLSX with a document of Word in it, which says of itself what it is too. */
  const withWordInside = (): Buffer => {
    const types =
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml';
    const embedded = composeWorkbookZip('xlsx', { ...stored, types });
    return composeWorkbookZip('xlsx', { ...stored, embedded });
  };

  /**
   * An XLSX with what Excel leaves after the name of a part, for the part to grow into. The table of
   * the file does not count it. That part, the last one here, says what the others are.
   */
  const withRoomToGrow = (): Buffer => {
    const room = Buffer.concat([Buffer.from('20a2040228a00002', 'hex'), Buffer.alloc(512)]);
    const zip = withWordInside();
    const headAt = zip.lastIndexOf('PK\x03\x04');
    const nameEnd = headAt + 30 + zip.readUInt16LE(headAt + 26);
    const bytes = Buffer.concat([zip.subarray(0, nameEnd), room, zip.subarray(nameEnd)]);
    bytes.writeUInt16LE(room.length, headAt + 28);
    const tableAt = bytes.length - 6;
    bytes.writeUInt32LE(bytes.readUInt32LE(tableAt) + room.length, tableAt);
    return bytes;
  };

  /** What an XLSX says of its workbook. */
  const sheetTypes = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml';

  /** The class Excel names in what it makes. */
  const excel97 = '2008020000000000c000000000000046';

  /** The records an XLS starts with: BOF, then `type`. */
  const recordsOf = (type: number): Buffer =>
    Buffer.concat([
      Buffer.from([0x09, 0x08, 16, 0]),
      Buffer.alloc(16),
      Buffer.from([type, 0, 2, 0]),
    ]);

  it.each<[string, name: string, bytes: () => Buffer]>([
    ['a PDF', 'bien-ban.pdf', () => BLANK_PDF],
    ['a photo', 'anh.jpg', () => PIXEL_JPEG],
    ['an XLSX', 'SAO-KE.XLSX', () => xlsx],
    ['an XLSX with a comment after it', 'sao-ke.xlsx', withComment],
    ['an XLSX of Excel on the web', 'sao-ke.xlsx', () => withPart('xl/workbook22.xml')],
    ['an XLSX whose parts are not deflated', 'a.xlsx', () => composeWorkbookZip('xlsx', stored)],
    ['an XLSX that counts bytes in its table alone', 'a.xlsx', withCountsInTable],
    ['an XLSX with a Word file in it', 'a.xlsx', withWordInside],
    ['an XLSX with room for a part to grow, as Excel writes it', 'a.xlsx', withRoomToGrow],
    ['an XLS', 'sao-ke.xls', () => composeCompoundFile('Workbook', { content: recordsOf(0xe1) })],
    ['an XLS of Excel 97', 'a.xls', () => composeCompoundFile('Workbook', { madeBy: excel97 })],
    ['an XLS of Excel 5.0', 'sao-ke.xls', () => composeCompoundFile('Book')],
    ['an XLS whose names are in capitals', 'sao-ke.xls', () => composeCompoundFile('WORKBOOK')],
  ])('takes %s', async (_case, name, bytes) => {
    expect(await refusalOf(name, bytes())).toBeNull();
  });

  it.each(['bien-ban.docx', 'sao-ke.csv', 'sao-ke.xlsm', 'sao-ke.xlsx.exe', 'sao-ke', 'xls'])(
    'MSG-CHUNG-28: names the type of %s, whatever is in it',
    async (name) => {
      expect(await refusalOf(name, xlsx)).toBe(UploadFileTypeNotAllowed);
    },
  );

  it.each<[string, name: string, bytes: () => Buffer]>([
    ['a program named PDF', 'a.pdf', () => Buffer.from('MZ\x90\x00')],
    ['a program named XLSX', 'a.xlsx', () => Buffer.from('MZ\x90\x00')],
    ['a program named XLS', 'a.xls', () => Buffer.concat([Buffer.from('MZ'), Buffer.alloc(9_999)])],
    ['a file of no bytes', 'a.xlsx', () => Buffer.alloc(0)],
    ['a table of a web page named XLS', 'a.xls', () => Buffer.from('<table>'.repeat(99))],
    ['a Word file named XLSX', 'a.xlsx', () => withPart('word/document.xml')],
    ['an XLSM named XLSX', 'a.xlsx', () => composeWorkbookZip('xlsm')],
    ['an XLTX named XLSX', 'a.xlsx', () => composeWorkbookZip('xltx')],
    [
      'an XLSX with macros in it',
      'a.xlsx',
      () => composeWorkbookZip('xlsx', { others: ['xl/vbaProject.bin'] }),
    ],
    [
      'an XLSX that says what it is in too many words',
      'a.xlsx',
      () => composeWorkbookZip('xlsx', { types: `${' '.repeat(2 ** 21)}${sheetTypes}` }),
    ],
    ['an XLSX cut short', 'a.xlsx', () => xlsx.subarray(0, -30)],
    ['an XLSX without its start', 'a.xlsx', () => xlsx.subarray(99)],
    [
      'an XLSX without its middle',
      'a.xlsx',
      () => Buffer.concat([xlsx.subarray(0, 99), xlsx.subarray(199)]),
    ],
    ['an XLSX named XLS', 'a.xls', () => xlsx],
    ['an XLS named XLSX', 'a.xlsx', () => xls],
    ['an XLSX that a password opens', 'a.xlsx', () => composeCompoundFile('EncryptedPackage')],
    [
      'an XLS that a password opens',
      'a.xls',
      () => composeCompoundFile('Workbook', { content: recordsOf(0x2f) }),
    ],
    ['a Word file named XLS', 'a.xls', () => composeCompoundFile('WordDocument')],
    ['an XLS cut short', 'a.xls', () => xls.subarray(0, 1_000)],
    ['an XLS without its last sheets', 'a.xls', () => xls.subarray(0, -1)],
    ['the first bytes of an XLS', 'a.xls', () => xls.subarray(0, 8)],
  ])('MSG-CHUNG-27: refuses %s', async (_case, name, bytes) => {
    expect(await refusalOf(name, bytes())).toBe(UploadFileInvalid);
  });

  it.each([
    ['Word 97', '0609020000000000c000000000000046'],
    ['Word 6.0', '0009020000000000c000000000000046'],
    ['PowerPoint', '108d81649b4fcf1186ea00aa00b929e8'],
    ['Outlook', '0b0d020000000000c000000000000046'],
  ])(
    'MSG-CHUNG-27: refuses a file of %s named XLS with a table of Excel in it',
    async (_program, madeBy) => {
      const file = composeCompoundFile('Workbook', { madeBy });
      expect(await refusalOf('a.xls', file)).toBe(UploadFileInvalid);
    },
  );
});
