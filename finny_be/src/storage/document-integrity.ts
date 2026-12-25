import { crc32 } from 'node:zlib';

/** Where a PDF says how it ends: only spaces and line ends may follow (E87). */
const PDF_TAIL_BYTES = 1024;
const PDF_TAIL = /startxref\s+(\d+)\s+%%EOF\s*$/;

/**
 * Whether a PDF is whole: it ends with its mark, and the table it names lies in it. A file cut
 * short is caught here, since a reader would mend it and open what is left.
 */
export const isPdfWhole = (bytes: Buffer): boolean => {
  const tail = bytes.subarray(-PDF_TAIL_BYTES).toString('latin1');
  const tableAt = PDF_TAIL.exec(tail)?.[1];
  return tableAt !== undefined && Number(tableAt) < bytes.length;
};

const JPEG_MARKER = 0xff;
const JPEG_START_OF_SCAN = 0xda;
const JPEG_END = Buffer.from([0xff, 0xd9]);
/** In the range of the frames, but tables and extensions. */
const JPEG_NOT_FRAMES: ReadonlySet<number> = new Set([0xc4, 0xc8, 0xcc]);

const isJpegFrame = (marker: number): boolean =>
  marker >= 0xc0 && marker <= 0xcf && !JPEG_NOT_FRAMES.has(marker);

/**
 * Whether a JPEG has a frame with a size, then its data up to the end mark. What a phone adds after
 * that mark is let through; the data itself is not decoded.
 */
export const isJpegWhole = (bytes: Buffer): boolean => {
  let at = 2;
  let hasFrame = false;
  while (at + 4 <= bytes.length && bytes[at] === JPEG_MARKER) {
    const marker = bytes.readUInt8(at + 1);
    if (marker === JPEG_MARKER) {
      // Padding before a marker.
      at += 1;
    } else {
      const end = at + 2 + bytes.readUInt16BE(at + 2);
      if (end > bytes.length) {
        return false;
      }
      if (marker === JPEG_START_OF_SCAN) {
        return hasFrame && bytes.indexOf(JPEG_END, end) !== -1;
      }
      if (isJpegFrame(marker) && end - at >= 9) {
        hasFrame = bytes.readUInt16BE(at + 5) > 0 && bytes.readUInt16BE(at + 7) > 0;
      }
      at = end;
    }
  }
  return false;
};

const PNG_SIGNATURE_BYTES = 8;
const PNG_HEADER_BYTES = 13;
/** The length and the name before the data of a chunk, the checksum after it. */
const PNG_CHUNK_HEAD_BYTES = 8;
const PNG_CHECKSUM_BYTES = 4;
/**
 * Each chunk costs the main thread a little, and one may be empty. A photo of 20 MB in pieces of 1 KB,
 * smaller than any program writes, has a fifth of these.
 */
const PNG_MAX_CHUNKS = 100_000;

/**
 * Whether a PNG has its header with a size, some data and its end, each chunk with the checksum it
 * was written with. Bytes after the end are let through; the data is not inflated.
 */
export const isPngWhole = (bytes: Buffer): boolean => {
  let at = PNG_SIGNATURE_BYTES;
  let hasData = false;
  for (
    let count = 0;
    count < PNG_MAX_CHUNKS && at + PNG_CHUNK_HEAD_BYTES + PNG_CHECKSUM_BYTES <= bytes.length;
    count += 1
  ) {
    const length = bytes.readUInt32BE(at);
    const name = bytes.toString('latin1', at + 4, at + PNG_CHUNK_HEAD_BYTES);
    const data = at + PNG_CHUNK_HEAD_BYTES;
    const end = data + length;
    if (
      end + PNG_CHECKSUM_BYTES > bytes.length ||
      crc32(bytes.subarray(at + 4, end)) !== bytes.readUInt32BE(end)
    ) {
      return false;
    }
    if (at === PNG_SIGNATURE_BYTES) {
      const isHeader =
        name === 'IHDR' &&
        length === PNG_HEADER_BYTES &&
        bytes.readUInt32BE(data) > 0 &&
        bytes.readUInt32BE(data + 4) > 0;
      if (!isHeader) {
        return false;
      }
    }
    hasData ||= name === 'IDAT' && length > 0;
    if (name === 'IEND') {
      return hasData;
    }
    at = end + PNG_CHECKSUM_BYTES;
  }
  return false;
};
