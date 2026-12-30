import { crc32, deflateRawSync, deflateSync } from 'node:zlib';
import writeXlsxFile from 'write-excel-file/node';

/**
 * Small documents for the uploads of FIN-02 (mục 2.3 dòng 17) and of FIN-13 UC 4.13. The passwords
 * are made up for the tests. `BLANK_PDF` in a file, the two others come from qpdf 11:
 *   qpdf --encrypt mat-khau-mo-thu mat-khau-chu-thu 256 -- blank.pdf open-password.pdf
 *   qpdf --encrypt "" mat-khau-chu-thu 256 --modify=none --print=none -- blank.pdf owner-only.pdf
 */

const PDF_OBJECTS = [
  '<< /Type /Catalog /Pages 2 0 R >>',
  '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
  '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] >>',
];

/** One blank page, then `extra` objects: a way to make it as large as a test needs. */
export const composePdf = (extra: readonly string[] = []): Buffer => {
  const offsets: number[] = [];
  let text = '%PDF-1.7\n';
  [...PDF_OBJECTS, ...extra].forEach((body, index) => {
    offsets.push(text.length);
    text += `${index + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('');
  const size = offsets.length + 1;
  return Buffer.from(
    `${text}xref\n0 ${size}\n0000000000 65535 f \n${xref}` +
      `trailer\n<< /Size ${size} /Root 1 0 R >>\nstartxref\n${text.length}\n%%EOF\n`,
    'latin1',
  );
};

export const BLANK_PDF = composePdf();

/** Asks for a password to be read. */
export const OPEN_PASSWORD_PDF = Buffer.from(
  'JVBERi0xLjcKJb/3ov4KMSAwIG9iago8PCAvRXh0ZW5zaW9ucyA8PCAvQURCRSA8PCAvQmFzZVZlcnNpb24gLzEuNyAv' +
    'RXh0ZW5zaW9uTGV2ZWwgOCA+PiA+PiAvUGFnZXMgMiAwIFIgL1R5cGUgL0NhdGFsb2cgPj4KZW5kb2JqCjIgMCBvYmoK' +
    'PDwgL0NvdW50IDEgL0tpZHMgWyAzIDAgUiBdIC9UeXBlIC9QYWdlcyA+PgplbmRvYmoKMyAwIG9iago8PCAvTWVkaWFC' +
    'b3ggWyAwIDAgNTk1IDg0MiBdIC9QYXJlbnQgMiAwIFIgL1R5cGUgL1BhZ2UgPj4KZW5kb2JqCjQgMCBvYmoKPDwgL0NG' +
    'IDw8IC9TdGRDRiA8PCAvQXV0aEV2ZW50IC9Eb2NPcGVuIC9DRk0gL0FFU1YzIC9MZW5ndGggMzIgPj4gPj4gL0ZpbHRl' +
    'ciAvU3RhbmRhcmQgL0xlbmd0aCAyNTYgL08gPDljMmZmNTlhYzFmMzg2YjFlZDNkYzRkZGNiMmNhODBhNzI5OWJjY2E3' +
    'YmQxOGNmYTAwZDhlOWZjNDkwMTJkZDY4YzQ3ZDRiMjM4NWI3ODdjYjdlYzNkOTg3NDNjODMyOT4gL09FIDwwNGM0ZTM3' +
    'ODE4OGRiNDI2MjU4NGQ0NzhmNTU1M2FhZjhiNWJkNDUzMGUzMTVlZGEwM2UwZGIwZWI3YjhhMWEwPiAvUCAtNCAvUGVy' +
    'bXMgPDk5OTA5ZmRjZjZiNzk4ZGU3NjBiMjg1ZDVmNjhlZDc4PiAvUiA2IC9TdG1GIC9TdGRDRiAvU3RyRiAvU3RkQ0Yg' +
    'L1UgPDI4YTI4NjliYTdlZmY4YWUyOGRhNTBjNjcwOGIxN2YyNmY4MWM1MjBiNWY1MzM5YWFiZDU3NTdlMTI5ZTMyZWFi' +
    'YmM4MDE4YTA5YWNmNDdlMTliNTNmMzdiNWExMTYwNj4gL1VFIDxlMDc1ZThlNzRjYjg3ZmUyZTY3YmJlMTQyN2FiNjk0' +
    'MTkxODA5YWE1NzMzNTdiNTM0OWZlODQzOTJhYzFjMDg5PiAvViA1ID4+CmVuZG9iagp4cmVmCjAgNQowMDAwMDAwMDAw' +
    'IDY1NTM1IGYgCjAwMDAwMDAwMTUgMDAwMDAgbiAKMDAwMDAwMDEzMCAwMDAwMCBuIAowMDAwMDAwMTg5IDAwMDAwIG4g' +
    'CjAwMDAwMDAyNjIgMDAwMDAgbiAKdHJhaWxlciA8PCAvUm9vdCAxIDAgUiAvU2l6ZSA1IC9JRCBbPDU4Yzg4YzdlZjk0' +
    'NWIwMGQwMmM5YWY5NTdiNWRkZmFhPjw1OGM4OGM3ZWY5NDViMDBkMDJjOWFmOTU3YjVkZGZhYT5dIC9FbmNyeXB0IDQg' +
    'MCBSID4+CnN0YXJ0eHJlZgo4MDkKJSVFT0YK',
  'base64',
);

/** Read without a password; changing and printing it are not allowed. */
export const OWNER_PASSWORD_PDF = Buffer.from(
  'JVBERi0xLjcKJb/3ov4KMSAwIG9iago8PCAvRXh0ZW5zaW9ucyA8PCAvQURCRSA8PCAvQmFzZVZlcnNpb24gLzEuNyAv' +
    'RXh0ZW5zaW9uTGV2ZWwgOCA+PiA+PiAvUGFnZXMgMiAwIFIgL1R5cGUgL0NhdGFsb2cgPj4KZW5kb2JqCjIgMCBvYmoK' +
    'PDwgL0NvdW50IDEgL0tpZHMgWyAzIDAgUiBdIC9UeXBlIC9QYWdlcyA+PgplbmRvYmoKMyAwIG9iago8PCAvTWVkaWFC' +
    'b3ggWyAwIDAgNTk1IDg0MiBdIC9QYXJlbnQgMiAwIFIgL1R5cGUgL1BhZ2UgPj4KZW5kb2JqCjQgMCBvYmoKPDwgL0NG' +
    'IDw8IC9TdGRDRiA8PCAvQXV0aEV2ZW50IC9Eb2NPcGVuIC9DRk0gL0FFU1YzIC9MZW5ndGggMzIgPj4gPj4gL0ZpbHRl' +
    'ciAvU3RhbmRhcmQgL0xlbmd0aCAyNTYgL08gPGNjNDU5MzI5MmM2MjZkYjdmNzUxMjFkNzAyN2MzOTM0MDFhMTQzMDA5' +
    'Nzk1MGUwOWMzMGE2MmE4ZTQ4ZjdmZWVjM2I3M2NmYjBkZmNmMTVjNzlkZWJlZDIxZDgwODgyOD4gL09FIDwwNmMyY2Y3' +
    'OGU2MTU0OTU1NjRjN2QxNmYxYjRmNTNkYzFjYmRlZjk2MTllY2EwZTkwODQ5YjI3M2ExM2Y5NzM4PiAvUCAtMzM3NiAv' +
    'UGVybXMgPDdkN2UzNDA5MDIzMzM1MDVjNjliNTFiODc2Y2JkOGJmPiAvUiA2IC9TdG1GIC9TdGRDRiAvU3RyRiAvU3Rk' +
    'Q0YgL1UgPDdhZGMxNzAyZTg0NTIzYjU3Mzc2NGQyY2ZlNzMxMWFkOWEwZmIyNWYyM2UwMmRlZDg5MjIyMzNjYjUyNGVk' +
    'YzQ4YzMxMjc5M2Y2M2YxMzFjMWMzMGZiYTI0MGJiNDcxOT4gL1VFIDxjODVkNzk0NzhmNzNiMWE2NWRjMGU5ODE5Nzdk' +
    'NGVlZGViNzQ2Y2RkMDMyZWQ4ZWVmYzg3YzYyMDY3ZDhlMDJkPiAvViA1ID4+CmVuZG9iagp4cmVmCjAgNQowMDAwMDAw' +
    'MDAwIDY1NTM1IGYgCjAwMDAwMDAwMTUgMDAwMDAgbiAKMDAwMDAwMDEzMCAwMDAwMCBuIAowMDAwMDAwMTg5IDAwMDAw' +
    'IG4gCjAwMDAwMDAyNjIgMDAwMDAgbiAKdHJhaWxlciA8PCAvUm9vdCAxIDAgUiAvU2l6ZSA1IC9JRCBbPGNkNDNjYjVj' +
    'MmE1YmYyMDYwZTk1YTE1YzM0NmQ5ZjdmPjxjZDQzY2I1YzJhNWJmMjA2MGU5NWExNWMzNDZkOWY3Zj5dIC9FbmNyeXB0' +
    'IDQgMCBSID4+CnN0YXJ0eHJlZgo4MTIKJSVFT0YK',
  'base64',
);

/** 1 x 1. */
export const PIXEL_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4//8/AAX+Av4N70a4AAAAAElFTkSuQmCC',
  'base64',
);

/** 1 x 1. */
export const PIXEL_JPEG = Buffer.from(
  '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDABsSFBcUERsXFhceHBsgKEIrKCUlKFE6PTBCYFVlZF9VXVtqeJmBanGQc1td' +
    'hbWGkJ6jq62rZ4C8ybqmx5moq6T/2wBDARweHigjKE4rK06kbl1upKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSk' +
    'pKSkpKSkpKSkpKSkpKSkpKSkpKT/wAARCAABAAEDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcI' +
    'CQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRol' +
    'JicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ip' +
    'qrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAA' +
    'AAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLR' +
    'ChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaX' +
    'mJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEA' +
    'PwDpqKKKAP/Z',
  'base64',
);

/** 1 x 1. */
export const PIXEL_WEBP = Buffer.from(
  'UklGRiQAAABXRUJQVlA4IBgAAAAwAQCdASoBAAEAAUAmJaQAA3AA/vz0AAA=',
  'base64',
);

/** The first bytes of a photo of a phone. */
export const HEIC_HEAD = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypheic')]);

/** One sheet of one cell, as Excel has written it since 2007. */
export const composeXlsx = (): Promise<Buffer> =>
  writeXlsxFile([{ sheet: 'Sao kê', data: [[{ value: '331' }]] }]).toBuffer();

/** What `[Content_Types].xml` says the part of the workbook is, by the end of the name. */
const WORKBOOK_TYPES = {
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml',
  xlsm: 'application/vnd.ms-excel.sheet.macroEnabled.main+xml',
  xltx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.template.main+xml',
};

/** A ZIP file of these parts, each deflated, or as it is with `isStored`. */
const composeZip = (parts: ReadonlyMap<string, Buffer>, isStored: boolean): Buffer => {
  const heads: Buffer[] = [];
  const table: Buffer[] = [];
  let at = 0;
  for (const [name, bytes] of parts) {
    const packed = isStored ? bytes : deflateRawSync(bytes);
    // From "version needed" to the length of the name: the same in both places.
    const facts = Buffer.alloc(24);
    facts.writeUInt16LE(20, 0);
    facts.writeUInt16LE(isStored ? 0 : 8, 4);
    facts.writeUInt32LE(crc32(bytes), 10);
    facts.writeUInt32LE(packed.length, 14);
    facts.writeUInt32LE(bytes.length, 18);
    facts.writeUInt16LE(name.length, 22);
    const place = Buffer.alloc(16);
    place.writeUInt32LE(at, 12);
    const head = [Buffer.from('PK\x03\x04', 'latin1'), facts, Buffer.alloc(2), Buffer.from(name)];
    heads.push(...head, packed);
    table.push(Buffer.from('PK\x01\x02\x14\x00', 'latin1'), facts, place, Buffer.from(name));
    at += Buffer.concat([...head, packed]).length;
  }
  const end = Buffer.alloc(22);
  end.write('PK\x05\x06', 'latin1');
  end.writeUInt16LE(parts.size, 8);
  end.writeUInt16LE(parts.size, 10);
  end.writeUInt32LE(Buffer.concat(table).length, 12);
  end.writeUInt32LE(at, 16);
  return Buffer.concat([...heads, ...table, end]);
};

/**
 * A workbook of Excel since 2007 whose first part says that it is one of `type`, or says `types`
 * instead. `others`: the names of parts it holds besides. `embedded`: a document in the workbook,
 * which then says last what it is, as LibreOffice does.
 */
export const composeWorkbookZip = (
  type: keyof typeof WORKBOOK_TYPES,
  {
    others = [],
    types = `<Types><Override PartName="/xl/workbook.xml" ContentType="${WORKBOOK_TYPES[type]}"/></Types>`,
    embedded,
    isStored = false,
  }: { others?: string[]; types?: string; embedded?: Buffer; isStored?: boolean } = {},
): Buffer => {
  const typesPart: [string, Buffer] = ['[Content_Types].xml', Buffer.from(types)];
  const parts: [string, Buffer][] = [
    ['xl/workbook.xml', Buffer.from('<workbook/>')],
    ...others.map((name): [string, Buffer] => [name, Buffer.from(name)]),
  ];
  return composeZip(
    new Map(
      embedded
        ? [['xl/embeddings/bien-ban.docx', embedded], ...parts, typesPart]
        : [typesPart, ...parts],
    ),
    isStored,
  );
};

const COMPOUND_SECTOR_BYTES = 512;
const COMPOUND_ENTRY_BYTES = 128;
/** What ends a chain of sectors, and what no sector is. */
const END_OF_CHAIN = 0xfffffffe;
const NO_SECTOR = 0xffffffff;

/**
 * A document of Office before 2007 (MS-CFB): the head, one sector with the table of the others, one
 * with the directory, then the 4 KB of `stream`, which starts with `content`. `madeBy`: the class of
 * the program that made it, in hex, which some leave out.
 */
export const composeCompoundFile = (
  stream: string,
  { content = Buffer.alloc(0), madeBy = '' }: { content?: Buffer; madeBy?: string } = {},
): Buffer => {
  const streamSectors = 8;
  const head = Buffer.alloc(COMPOUND_SECTOR_BYTES);
  Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]).copy(head);
  head.writeUInt16LE(0x3e, 24);
  head.writeUInt16LE(3, 26);
  head.writeUInt16LE(0xfffe, 28);
  head.writeUInt16LE(Math.log2(COMPOUND_SECTOR_BYTES), 30);
  head.writeUInt16LE(6, 32);
  head.writeUInt32LE(1, 44);
  head.writeUInt32LE(1, 48);
  head.writeUInt32LE(4_096, 56);
  head.writeUInt32LE(END_OF_CHAIN, 60);
  head.writeUInt32LE(END_OF_CHAIN, 68);
  head.fill(0xff, 76);
  head.writeUInt32LE(0, 76);

  const table = Buffer.alloc(COMPOUND_SECTOR_BYTES, 0xff);
  table.writeUInt32LE(0xfffffffd, 0);
  table.writeUInt32LE(END_OF_CHAIN, 4);
  Array.from({ length: streamSectors }, (_sector, index) =>
    table.writeUInt32LE(index === streamSectors - 1 ? END_OF_CHAIN : index + 3, 4 * (index + 2)),
  );

  const entryOf = (name: string, type: number, child: number, start: number, size: number) => {
    const entry = Buffer.alloc(COMPOUND_ENTRY_BYTES);
    entry.write(name, 'utf16le');
    entry.writeUInt16LE((name.length + 1) * 2, 64);
    entry.writeUInt8(type, 66);
    entry.writeUInt8(1, 67);
    entry.writeUInt32LE(NO_SECTOR, 68);
    entry.writeUInt32LE(NO_SECTOR, 72);
    entry.writeUInt32LE(child, 76);
    entry.writeUInt32LE(start, 116);
    entry.writeUInt32LE(size, 120);
    return entry;
  };
  const root = entryOf('Root Entry', 5, 1, END_OF_CHAIN, 0);
  root.write(madeBy, 80, 'hex');
  const directory = Buffer.concat([
    root,
    entryOf(stream, 2, NO_SECTOR, 2, streamSectors * COMPOUND_SECTOR_BYTES),
    Buffer.alloc(2 * COMPOUND_ENTRY_BYTES),
  ]);
  const streamed = Buffer.alloc(streamSectors * COMPOUND_SECTOR_BYTES);
  content.copy(streamed);
  return Buffer.concat([head, table, directory, streamed]);
};

/** A PDF whose page tree is in an object stream that inflates to `megabytes` of spaces. */
export const composeInflatingPdf = (megabytes: number): Buffer => {
  const head = Buffer.from('1 0 2 33 3 80 ', 'latin1');
  const packed = deflateSync(Buffer.concat([head, Buffer.alloc(megabytes * 1024 * 1024, ' ')]));
  const stream = (dictionary: string, bytes: Buffer): Buffer =>
    Buffer.concat([
      Buffer.from(`<< ${dictionary} /Length ${bytes.length} >>\nstream\n`, 'latin1'),
      bytes,
      Buffer.from('\nendstream\nendobj\n', 'latin1'),
    ]);
  const start = Buffer.from('%PDF-1.7\n4 0 obj\n', 'latin1');
  const objects = stream('/Type /ObjStm /N 3 /First 14 /Filter /FlateDecode', packed);
  const xrefAt = start.length + objects.length;
  const row = (type: number, value: number, index: number): Buffer => {
    const bytes = Buffer.alloc(6);
    bytes.writeUInt8(type, 0);
    bytes.writeUInt32BE(value, 1);
    bytes.writeUInt8(index, 5);
    return bytes;
  };
  const rows = [
    row(0, 0, 255),
    row(2, 4, 0),
    row(2, 4, 1),
    row(2, 4, 2),
    row(1, '%PDF-1.7\n'.length, 0),
    row(1, xrefAt, 0),
  ];
  return Buffer.concat([
    start,
    objects,
    Buffer.from('5 0 obj\n', 'latin1'),
    stream('/Type /XRef /Size 6 /W [1 4 1] /Root 1 0 R', Buffer.concat(rows)),
    Buffer.from(`startxref\n${xrefAt}\n%%EOF\n`, 'latin1'),
  ]);
};
