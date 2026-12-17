import { detectDocumentType } from './document-type';

const bytes = (...head: number[]): Buffer => Buffer.concat([Buffer.from(head), Buffer.alloc(16)]);
const ascii = (text: string): Buffer =>
  Buffer.concat([Buffer.from(text, 'latin1'), Buffer.alloc(16)]);

describe('detectDocumentType (QT-44.2 f, QT-36c b)', () => {
  it.each([
    ['a PDF', ascii('%PDF-1.7'), 'application/pdf'],
    ['a JPEG', bytes(0xff, 0xd8, 0xff, 0xe0), 'image/jpeg'],
    ['a PNG', bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a), 'image/png'],
    ['a WebP', ascii('RIFF\u0000\u0000\u0000\u0000WEBPVP8 '), 'image/webp'],
    ['a HEIC photo', ascii('\u0000\u0000\u0000\u0018ftypheic'), 'image/heic'],
  ])('reads %s by its content', (_name, content, type) => {
    expect(detectDocumentType(content)).toBe(type);
  });

  it('reads anything else as no document, whatever it is called (R14)', () => {
    expect(detectDocumentType(ascii('PK\u0003\u0004 word document'))).toBeNull();
    expect(detectDocumentType(Buffer.alloc(0))).toBeNull();
  });
});
