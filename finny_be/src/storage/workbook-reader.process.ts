import { crc32, inflateRawSync } from 'node:zlib';
import type { IZipEntry } from './workbook-check';
import type { TWorkbookReading } from './workbook-reader';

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
    const part = packing === STORED ? packed : inflate(packed, room);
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
    sheets: sheets.map(({ sheet, data }) => {
      const filledRowCount = data.filter((row) => row.some((cell) => cell !== null)).length;
      const rows = filledRowCount > ask.maxFilledRows ? null : data;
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
