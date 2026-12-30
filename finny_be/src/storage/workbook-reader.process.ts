import { crc32, inflateRawSync } from 'node:zlib';
import type { IZipEntry } from './workbook-check';
import type { TWorkbookCell, TWorkbookReading } from './workbook-reader';

/** The file, what its table says it holds, and its limits, as `workbook-reader.ts` sends them. */
interface IAsk {
  bytes: Uint8Array;
  entries: IZipEntry[];
  maxFilledRows: number;
  memoryLimitBytes: number;
}

/** A part of a workbook: its name, and what is in it. */
type TPart = [name: string, bytes: Buffer];

/** What the library reads: of the rest, the pictures of a sheet may be larger than all of it. */
const READ_PART = /\.xml(\.rels)?$/;
/** The two parts it looks for under one name each, which Excel on the web numbers. */
const NUMBERED_PART = /^(xl\/(?:_rels\/)?workbook)\d+(?=\.xml)/;

/** How often what is taken out is held: as it comes, in a file, by the library, and as text. */
const COPIES = 4;

const ZIP_START = Buffer.from('PK\x03\x04', 'latin1');
const ZIP_HEAD_BYTES = 30;
const ZIP_ENTRY = Buffer.from('PK\x01\x02', 'latin1');
const ZIP_END = Buffer.from('PK\x05\x06', 'latin1');
/** The oldest program that can read what `composeFile` writes. */
const ZIP_VERSION = 10;
const STORED = 0;
/** 1 January 1980, before which there is no day in a ZIP file. */
const FIRST_DAY = 0x21;

const uint16 = (...values: number[]): Buffer => {
  const bytes = Buffer.alloc(2 * values.length);
  values.forEach((value, index) => bytes.writeUInt16LE(value, 2 * index));
  return bytes;
};

const uint32 = (...values: number[]): Buffer => {
  const bytes = Buffer.alloc(4 * values.length);
  values.forEach((value, index) => bytes.writeUInt32LE(value, 4 * index));
  return bytes;
};

/** `null` when it is larger than `room`. */
const inflate = (packed: Buffer, room: number): Buffer | null => {
  try {
    return inflateRawSync(packed, { maxOutputLength: Math.max(room, 1) });
  } catch (error) {
    if (error instanceof RangeError) {
      return null;
    }
    throw error;
  }
};

/** What only the part of a sheet has in it, whatever the file calls that part. */
const SHEET_ELEMENT = 'sheetData';
// What a sheet is made of. Programs other than Excel may put a prefix before a name: `<x:c r="A1">`.
/** A cell with something in it: its prefix, its attributes, and what is in it. */
const CELL = /<((?:\w+:)?)c\s([^<>]*[^<>/])>([\s\S]*?)<\/\1c>/g;
const FORMULA = /<(?:\w+:)?f[\s/>]/;
const VALUE = /<(?:\w+:)?v(?:\s[^<>]*|\/)?>([^<]*)/;
const ERROR_TYPE = /\bt=["']e["']/;
const TEXT_TYPE = /\bt=["']str["']/;
const ADDRESS = /\br=["'][A-Z]+\d+["']/;

/** Before the error of a broken cell that was made a text: a private character, which nobody types. */
const MARK = '\uE000';
/** The same as the text of its bytes. */
const MARK_BYTES = Buffer.from(MARK).toString('latin1');

/** The `error` of a broken cell, as `IWorkbookBrokenCell` has it; `null` for a sound one. */
const findError = (attributes: string, content: string): string | null => {
  const value = VALUE.exec(content)?.[1];
  if (ERROR_TYPE.test(attributes)) {
    return value?.trim() ?? '';
  }
  // `=IF(A2="","",A2)` may come to an empty text, which has its element with nothing in it.
  const isEmptyText = value !== undefined && TEXT_TYPE.test(attributes);
  return FORMULA.test(content) && !value?.trim() && !isEmptyText ? '' : null;
};

/**
 * The library takes a broken cell for an empty one, so each is made a text here, its error after
 * `MARK`. The bytes are read as Latin-1, where each is a character, whatever they stand for.
 */
const markBrokenCells = (sheet: Buffer): Buffer => {
  const xml = sheet.toString('latin1');
  if (!FORMULA.test(xml) && !ERROR_TYPE.test(xml)) {
    return sheet;
  }
  const pieces: Buffer[] = [];
  let at = 0;
  for (const match of xml.matchAll(CELL)) {
    const [cell, prefix = '', attributes = '', content = ''] = match;
    const error = findError(attributes, content);
    if (error !== null) {
      const address = ADDRESS.exec(attributes)?.[0] ?? '';
      const text = `<${prefix}v>${MARK_BYTES}${error}</${prefix}v>`;
      pieces.push(
        sheet.subarray(at, match.index),
        Buffer.from(`<${prefix}c ${address} t="str">${text}</${prefix}c>`, 'latin1'),
      );
      at = match.index + cell.length;
    }
  }
  return at === 0 ? sheet : Buffer.concat([...pieces, sheet.subarray(at)]);
};

/** The library makes one of "_x0000_", and no text of the database may hold it. */
const NUL = '\0';

/** A cell as the library gives it, a broken one told apart again. */
const toCell = (cell: string | number | boolean | Date | null): TWorkbookCell => {
  if (typeof cell !== 'string') {
    return cell;
  }
  if (cell.startsWith(MARK)) {
    return { error: cell.slice(MARK.length) };
  }
  return cell.includes(NUL) ? cell.replaceAll(NUL, '').trim() || null : cell;
};

/** The parts by the table of the file; `null` when there is no room for them all. */
const takeParts = ({ bytes, entries, memoryLimitBytes }: IAsk): TPart[] | null => {
  const file = Buffer.from(bytes);
  const parts: TPart[] = [];
  let room = Math.floor(memoryLimitBytes / COPIES);
  for (const { name, packing, packedBytes, headAt } of entries) {
    if (!READ_PART.test(name)) {
      continue;
    }
    const lengthsAt = headAt + 26;
    const packedAt =
      headAt + ZIP_HEAD_BYTES + file.readUInt16LE(lengthsAt) + file.readUInt16LE(lengthsAt + 2);
    const packed = file.subarray(packedAt, packedAt + packedBytes);
    const unpacked = packing === STORED ? packed : inflate(packed, room);
    const part = unpacked?.includes(SHEET_ELEMENT) ? markBrokenCells(unpacked) : unpacked;
    if (part === null || part.length > room) {
      return null;
    }
    room -= part.length;
    parts.push([name.replace(NUMBERED_PART, '$1'), part]);
  }
  return parts;
};

/** What a ZIP file says of a part twice, before it and in the table. */
const describePart = (nameBytes: Buffer, bytes: Buffer): Buffer =>
  Buffer.concat([
    uint16(ZIP_VERSION, 0, STORED, 0, FIRST_DAY),
    uint32(crc32(bytes), bytes.length, bytes.length),
    uint16(nameBytes.length, 0),
  ]);

/** A file of the parts, not packed: the library takes them in no other way. */
const composeFile = (parts: readonly TPart[]): Buffer => {
  const bodies: Buffer[] = [];
  const entries: Buffer[] = [];
  let at = 0;
  for (const [name, bytes] of parts) {
    const nameBytes = Buffer.from(name);
    const facts = describePart(nameBytes, bytes);
    bodies.push(ZIP_START, facts, nameBytes, bytes);
    entries.push(ZIP_ENTRY, uint16(ZIP_VERSION), facts, uint16(0, 0, 0), uint32(0, at), nameBytes);
    at += ZIP_HEAD_BYTES + nameBytes.length + bytes.length;
  }
  const table = Buffer.concat(entries);
  const end = [uint16(0, 0, parts.length, parts.length), uint32(table.length, at), uint16(0)];
  return Buffer.concat([...bodies, table, ZIP_END, ...end]);
};

/**
 * The build of the library for Node goes by what stands around each part and not by the table: it
 * reads no file that has the sizes after a part in 8 bytes, and waits for ever on one with two
 * bytes after its end. Here it is given a file with nothing left to go wrong but the sheets.
 * `null` when there is no room for it. The parts are let go before the library takes them out again.
 */
const repack = (ask: IAsk): Buffer | null => {
  const parts = takeParts(ask);
  return parts === null ? null : composeFile(parts);
};

const read = async (ask: IAsk): Promise<TWorkbookReading> => {
  const file = repack(ask);
  if (file === null) {
    return { sheets: null, refusal: 'TOO_HEAVY' };
  }
  const { default: readXlsxFile } = await import('read-excel-file/universal');
  const sheets = await readXlsxFile(file);
  return {
    // A sheet that is a chart comes without any.
    sheets: sheets.map(({ sheet, data = [] }) => {
      const filledRowCount = data.filter((row) => row.some((cell) => cell !== null)).length;
      const rows =
        filledRowCount > ask.maxFilledRows ? null : data.map((cells) => cells.map(toCell));
      return { name: sheet, filledRowCount, rows };
    }),
    refusal: null,
  };
};

process.once('message', (ask: IAsk) => {
  void read(ask)
    // In as many ways as there are to break a file.
    .catch((): TWorkbookReading => ({ sheets: null, refusal: 'UNREADABLE' }))
    .then((reading) => process.send?.(reading, () => process.exit()));
});
// Nobody is left to answer.
process.once('disconnect', () => process.exit());
