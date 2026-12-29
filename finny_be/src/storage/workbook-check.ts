import { inflateRawSync } from 'node:zlib';
import { startsWith } from './document-type';

/** Before each thing a ZIP file holds. */
const ZIP_START = 'PK\x03\x04';
/** From there to the name of the thing. */
const ZIP_HEAD_BYTES = 30;
/** How a thing is packed when it is not deflated. */
const STORED = 0;
/** At the end of a ZIP file: where the table of what it holds is. A comment may follow. */
const ZIP_END = Buffer.from('PK\x05\x06', 'latin1');
const ZIP_END_BYTES = 22;
const ZIP_COMMENT_MAX_BYTES = 0xffff;
const ZIP_ENTRY = 'PK\x01\x02';
/** Before the name of an entry. */
const ZIP_ENTRY_HEAD_BYTES = 46;

/** The names of what a ZIP file holds; `null` when its table cannot be read, as of one cut short. */
const readZipNames = (bytes: Buffer): string[] | null => {
  const endAt = bytes.lastIndexOf(ZIP_END);
  const lastBytes = bytes.length - endAt;
  if (
    endAt === -1 ||
    lastBytes < ZIP_END_BYTES ||
    lastBytes > ZIP_END_BYTES + ZIP_COMMENT_MAX_BYTES
  ) {
    return null;
  }
  const count = bytes.readUInt16LE(endAt + 10);
  const names: string[] = [];
  let at = bytes.readUInt32LE(endAt + 16);
  while (names.length < count) {
    const nameAt = at + ZIP_ENTRY_HEAD_BYTES;
    if (nameAt > endAt || !startsWith(bytes, at, ZIP_ENTRY)) {
      return null;
    }
    const nameEnd = nameAt + bytes.readUInt16LE(at + 28);
    names.push(bytes.toString('utf8', nameAt, nameEnd));
    at = nameEnd + bytes.readUInt16LE(at + 30) + bytes.readUInt16LE(at + 32);
  }
  return names;
};

/** The part that says what each of the others is. */
const TYPES_PART = '[Content_Types].xml';
/** Far more than Excel writes there: a file made to inflate without end is not followed. */
const TYPES_MAX_BYTES = 1024 * 1024;

/** What `TYPES_PART` says; `null` when the file has none that can be read. */
const readTypes = (bytes: Buffer): string | null => {
  const nameAt = bytes.indexOf(TYPES_PART);
  const at = nameAt - ZIP_HEAD_BYTES;
  if (at < 0 || !startsWith(bytes, at, ZIP_START)) {
    return null;
  }
  const packedAt = nameAt + TYPES_PART.length + bytes.readUInt16LE(at + 28);
  if (bytes.readUInt16LE(at + 8) === STORED) {
    return bytes.toString('utf8', packedAt, packedAt + bytes.readUInt32LE(at + 18));
  }
  try {
    // Deflated bytes say where they end: some programs leave their count out of this place.
    const packed = bytes.subarray(packedAt);
    return inflateRawSync(packed, { maxOutputLength: TYPES_MAX_BYTES }).toString('utf8');
  } catch {
    return null;
  }
};

/** The part Excel opens first. Excel on the web numbers it. */
const XLSX_WORKBOOK = /^xl\/workbook\d*\.xml$/i;
/** What that part is in an XLSX. In an XLSM or a template it is another one. */
const XLSX_WORKBOOK_TYPE = 'spreadsheetml.sheet.main+xml';
/** Where Office keeps macros, which an XLSX has none of. */
const MACROS = /(^|\/)vbaProject\.bin$/i;

/**
 * Whether bytes are a workbook of Excel 2007 or later without macros: a ZIP file that is whole and
 * has the part of the workbook, which neither a document of Word nor any other archive has. One that
 * asks for a password to be opened is no ZIP file.
 */
export const isXlsxWhole = (bytes: Buffer): boolean => {
  const names = startsWith(bytes, 0, ZIP_START) ? readZipNames(bytes) : null;
  return (
    names !== null &&
    names.some((name) => XLSX_WORKBOOK.test(name)) &&
    !names.some((name) => MACROS.test(name)) &&
    (readTypes(bytes)?.includes(XLSX_WORKBOOK_TYPE) ?? false)
  );
};

/** What Office before 2007 keeps any document in: sectors, and a directory that names streams. */
const COMPOUND_FILE = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];
const COMPOUND_HEAD_BYTES = 512;
/** Of the sectors with the tables of the file, how many its head has room for. */
const HEAD_TABLES_MAX = 109;
const DIRECTORY_ENTRY_BYTES = 128;
const STREAM = 2;
/** Where Excel keeps the sheets, since 97 and in 5.0. A name is the same in capitals or not. */
const XLS_STREAMS = ['WORKBOOK', 'BOOK'];
/** Of the first records of the sheets, the one that says a password opens them. */
const FILE_PASS = 0x2f;
const FIRST_RECORDS = 3;

/** Where the directory has the stream of that name, given in capitals; `undefined` without one. */
const findStream = (bytes: Buffer, name: string): number | undefined => {
  const nameBytes = 2 * name.length;
  let at = COMPOUND_HEAD_BYTES;
  while (at + DIRECTORY_ENTRY_BYTES <= bytes.length) {
    const isItsEntry =
      // The two zeros after the name are counted with it.
      bytes.readUInt16LE(at + 64) === nameBytes + 2 &&
      bytes.readUInt8(at + 66) === STREAM &&
      bytes.toString('utf16le', at, at + nameBytes).toUpperCase() === name;
    if (isItsEntry) {
      return at;
    }
    at += DIRECTORY_ENTRY_BYTES;
  }
  return undefined;
};

const asksForPassword = (bytes: Buffer, sheetsAt: number): boolean => {
  let at = sheetsAt;
  for (let count = 0; count < FIRST_RECORDS && at + 4 <= bytes.length; count += 1) {
    if (bytes.readUInt16LE(at) === FILE_PASS) {
      return true;
    }
    at += 4 + bytes.readUInt16LE(at + 2);
  }
  return false;
};

/**
 * Whether bytes are a workbook of Excel before 2007: a compound file whose directory and tables are
 * there, with the stream of the sheets, as long as the directory says, which no password is asked
 * for.
 */
export const isXlsWhole = (bytes: Buffer): boolean => {
  if (!startsWith(bytes, 0, COMPOUND_FILE) || bytes.length <= COMPOUND_HEAD_BYTES) {
    return false;
  }
  const sectorBytes = 2 ** bytes.readUInt16LE(30);
  // The head takes the place of one sector before the first.
  const startOf = (sector: number): number => (sector + 1) * sectorBytes;
  const tableCount = Math.min(bytes.readUInt32LE(44), HEAD_TABLES_MAX);
  const sectors = [
    bytes.readUInt32LE(48),
    ...Array.from({ length: tableCount }, (_table, index) => bytes.readUInt32LE(76 + 4 * index)),
  ];
  if (sectors.some((sector) => startOf(sector) >= bytes.length)) {
    return false;
  }
  const [entryAt] = XLS_STREAMS.flatMap((name) => findStream(bytes, name) ?? []);
  if (entryAt === undefined) {
    return false;
  }
  const sheetsAt = startOf(bytes.readUInt32LE(entryAt + 116));
  const sheetsBytes = bytes.readUInt32LE(entryAt + 120);
  // The sectors of the tables are none of the sheets.
  return sheetsBytes <= bytes.length - startOf(tableCount) && !asksForPassword(bytes, sheetsAt);
};
