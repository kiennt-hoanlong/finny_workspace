import { inflateRawSync } from 'node:zlib';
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

const ZIP_HEAD_BYTES = 30;
const ZIP_ENTRY_HEAD_BYTES = 46;
const ZIP_END_BYTES = 22;
const STORED = 0;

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

/** A file of the parts, not packed: the library takes them in no other way. */
const composeFile = (parts: readonly TPart[]): Buffer => {
  const bodies: Buffer[] = [];
  const table: Buffer[] = [];
  let at = 0;
  for (const [name, bytes] of parts) {
    const nameBytes = Buffer.from(name);
    const head = Buffer.alloc(ZIP_HEAD_BYTES);
    head.write('PK\x03\x04', 'latin1');
    head.writeUInt16LE(nameBytes.length, 26);
    bodies.push(head, nameBytes, bytes);
    const entry = Buffer.alloc(ZIP_ENTRY_HEAD_BYTES);
    entry.write('PK\x01\x02', 'latin1');
    entry.writeUInt32LE(bytes.length, 20);
    entry.writeUInt32LE(bytes.length, 24);
    entry.writeUInt16LE(nameBytes.length, 28);
    entry.writeUInt32LE(at, 42);
    table.push(entry, nameBytes);
    at += head.length + nameBytes.length + bytes.length;
  }
  const end = Buffer.alloc(ZIP_END_BYTES);
  end.write('PK\x05\x06', 'latin1');
  end.writeUInt16LE(parts.length, 8);
  end.writeUInt32LE(at, 16);
  return Buffer.concat([...bodies, ...table, end]);
};

/**
 * The build of the library for Node goes by what stands around each part and not by the table: it
 * reads no file that has the sizes after a part in 8 bytes, and waits for ever on one with two
 * bytes after its end. Here it is given a file with nothing left to go wrong but the sheets.
 */
const read = async (ask: IAsk): Promise<TWorkbookReading> => {
  const parts = takeParts(ask);
  if (parts === null) {
    return { sheets: null, refusal: 'TOO_HEAVY' };
  }
  const { default: readXlsxFile } = await import('read-excel-file/universal');
  const sheets = await readXlsxFile(composeFile(parts));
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
