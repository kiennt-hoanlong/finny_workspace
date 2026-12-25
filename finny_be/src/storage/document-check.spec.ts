import { crc32 } from 'node:zlib';
import { EApiErrorCode } from '@finny/shared';
import {
  BLANK_PDF,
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
});
