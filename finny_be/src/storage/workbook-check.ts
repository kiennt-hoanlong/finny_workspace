import { startsWith } from './document-type';

const ZIP_START = 'PK\x03\x04';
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

/** The part Excel opens first. Excel on the web numbers it. */
const XLSX_WORKBOOK = /^xl\/workbook\d*\.xml$/i;

/**
 * Whether bytes are a workbook of Excel 2007 or later: a ZIP file that is whole and has the part of
 * the workbook, which neither a document of Word nor any other archive has. What is in it is not
 * inflated. One that asks for a password to be opened is no ZIP file.
 */
export const isXlsxWhole = (bytes: Buffer): boolean =>
  startsWith(bytes, 0, ZIP_START) &&
  (readZipNames(bytes)?.some((name) => XLSX_WORKBOOK.test(name)) ?? false);

/** What Office before 2007 keeps any document in: sectors, and a directory that names streams. */
const COMPOUND_FILE = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];
const COMPOUND_HEAD_BYTES = 512;
/** Of the sectors with the tables of the file, how many its head has room for. */
const HEAD_TABLES_MAX = 109;
const DIRECTORY_ENTRY_BYTES = 128;
const STREAM = 2;
/** Where Excel keeps the sheets, since 97 and in 5.0, as the directory names it. */
const XLS_STREAMS = ['Workbook', 'Book'].map((name) => Buffer.from(`${name}\0`, 'utf16le'));
/** Of the first records of the sheets, the one that says a password opens them. */
const FILE_PASS = 0x2f;
const FIRST_RECORDS = 3;

/** Where the directory has a stream of that name; `undefined` without one. */
const findStream = (bytes: Buffer, name: Buffer): number | undefined => {
  let at = bytes.indexOf(name, COMPOUND_HEAD_BYTES);
  while (at !== -1 && at + DIRECTORY_ENTRY_BYTES <= bytes.length) {
    const isItsEntry =
      at % DIRECTORY_ENTRY_BYTES === 0 &&
      bytes.readUInt16LE(at + 64) === name.length &&
      bytes.readUInt8(at + 66) === STREAM;
    if (isItsEntry) {
      return at;
    }
    at = bytes.indexOf(name, at + 1);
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
 * there, with the stream of the sheets, which no password is asked for.
 */
export const isXlsWhole = (bytes: Buffer): boolean => {
  if (!startsWith(bytes, 0, COMPOUND_FILE) || bytes.length <= COMPOUND_HEAD_BYTES) {
    return false;
  }
  // The head takes the place of one sector before the first.
  const startOf = (sector: number): number => (sector + 1) * 2 ** bytes.readUInt16LE(30);
  const tableCount = Math.min(bytes.readUInt32LE(44), HEAD_TABLES_MAX);
  const sectors = [
    bytes.readUInt32LE(48),
    ...Array.from({ length: tableCount }, (_table, index) => bytes.readUInt32LE(76 + 4 * index)),
  ];
  if (sectors.some((sector) => startOf(sector) >= bytes.length)) {
    return false;
  }
  const [entryAt] = XLS_STREAMS.flatMap((name) => findStream(bytes, name) ?? []);
  return (
    entryAt !== undefined && !asksForPassword(bytes, startOf(bytes.readUInt32LE(entryAt + 116)))
  );
};
