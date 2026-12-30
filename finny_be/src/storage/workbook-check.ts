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

/** What the table of a ZIP file says of a thing in it. */
export interface IZipEntry {
  name: string;
  packing: number;
  packedBytes: number;
  /** Where the thing itself is, from `ZIP_START` on. */
  headAt: number;
}

/** What a ZIP file holds; `null` when its table cannot be read, as of one cut short. */
export const readZipEntries = (bytes: Buffer): IZipEntry[] | null => {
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
  const entries: IZipEntry[] = [];
  let at = bytes.readUInt32LE(endAt + 16);
  while (entries.length < count) {
    const nameAt = at + ZIP_ENTRY_HEAD_BYTES;
    if (nameAt > endAt || !startsWith(bytes, at, ZIP_ENTRY)) {
      return null;
    }
    const nameEnd = nameAt + bytes.readUInt16LE(at + 28);
    entries.push({
      name: bytes.toString('utf8', nameAt, nameEnd),
      packing: bytes.readUInt16LE(at + 10),
      packedBytes: bytes.readUInt32LE(at + 20),
      headAt: bytes.readUInt32LE(at + 42),
    });
    at = nameEnd + bytes.readUInt16LE(at + 30) + bytes.readUInt16LE(at + 32);
  }
  return entries;
};

/** The part that says what each of the others is. */
const TYPES_PART = '[Content_Types].xml';
/** Far more than Excel writes there: a file made to inflate without end is not followed. */
const TYPES_MAX_BYTES = 1024 * 1024;

/**
 * What `TYPES_PART` says; `null` when it cannot be read. It is found by the table: a document inside
 * the workbook has a part of that name too, and some programs count the bytes in the table alone.
 */
const readTypes = (bytes: Buffer, { packing, packedBytes, headAt }: IZipEntry): string | null => {
  const nameAt = headAt + ZIP_HEAD_BYTES;
  if (nameAt > bytes.length || !startsWith(bytes, headAt, ZIP_START)) {
    return null;
  }
  const packedAt = nameAt + bytes.readUInt16LE(headAt + 26) + bytes.readUInt16LE(headAt + 28);
  const packed = bytes.subarray(packedAt, packedAt + packedBytes);
  if (packing === STORED) {
    return packed.toString('utf8');
  }
  try {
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
  const entries = startsWith(bytes, 0, ZIP_START) ? (readZipEntries(bytes) ?? []) : [];
  const types = entries.find(({ name }) => name === TYPES_PART);
  return (
    types !== undefined &&
    entries.some(({ name }) => XLSX_WORKBOOK.test(name)) &&
    !entries.some(({ name }) => MACROS.test(name)) &&
    (readTypes(bytes, types)?.includes(XLSX_WORKBOOK_TYPE) ?? false)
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
/**
 * The class the directory starts with, when Word (since 97, and before), PowerPoint or Outlook made
 * the file: a table of Excel inside it has its sheets there too.
 */
const OTHER_PROGRAMS = [
  '0609020000000000c000000000000046',
  '0009020000000000c000000000000046',
  '108d81649b4fcf1186ea00aa00b929e8',
  '0b0d020000000000c000000000000046',
];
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
 * Whether bytes are a workbook of Excel before 2007: a compound file of no other program whose
 * directory and tables are there, with the stream of the sheets, as long as the directory says,
 * which no password is asked for.
 */
export const isXlsWhole = (bytes: Buffer): boolean => {
  if (!startsWith(bytes, 0, COMPOUND_FILE) || bytes.length <= COMPOUND_HEAD_BYTES) {
    return false;
  }
  const sectorBytes = 2 ** bytes.readUInt16LE(30);
  // The head takes the place of one sector before the first.
  const startOf = (sector: number): number => (sector + 1) * sectorBytes;
  const tableCount = Math.min(bytes.readUInt32LE(44), HEAD_TABLES_MAX);
  const directory = bytes.readUInt32LE(48);
  const sectors = [
    directory,
    ...Array.from({ length: tableCount }, (_table, index) => bytes.readUInt32LE(76 + 4 * index)),
  ];
  if (sectors.some((sector) => startOf(sector) >= bytes.length)) {
    return false;
  }
  const classAt = startOf(directory) + 80;
  if (OTHER_PROGRAMS.includes(bytes.toString('hex', classAt, classAt + 16))) {
    return false;
  }
  const [entryAt] = XLS_STREAMS.flatMap((name) => findStream(bytes, name) ?? []);
  if (entryAt === undefined) {
    return false;
  }
  const sheetsAt = startOf(bytes.readUInt32LE(entryAt + 116));
  const sheetsBytes = bytes.readUInt32LE(entryAt + 120);
  // The sectors of the tables and the first one of the directory are none of the sheets.
  const othersBytes = startOf(tableCount + 1);
  return sheetsBytes <= bytes.length - othersBytes && !asksForPassword(bytes, sheetsAt);
};

/** Where Office since 2007 keeps a document that a password opens, in the file it had before. */
const LOCKED_STREAM = 'ENCRYPTEDPACKAGE';

/**
 * Whether bytes are a document of Office 2007 or later that a password opens. Of which program it
 * is, a workbook or not, cannot be told without the password.
 */
export const isPackageLocked = (bytes: Buffer): boolean =>
  startsWith(bytes, 0, COMPOUND_FILE) && findStream(bytes, LOCKED_STREAM) !== undefined;
