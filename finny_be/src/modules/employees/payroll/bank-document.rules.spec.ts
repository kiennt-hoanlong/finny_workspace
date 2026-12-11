import { BANK_DOCUMENT_MAX_BYTES } from '@finny/shared';
import { checkBankDocument, detectDocumentType } from './bank-document.rules';

const bytes = (...head: number[]): Buffer => Buffer.concat([Buffer.from(head), Buffer.alloc(16)]);
const ascii = (text: string): Buffer =>
  Buffer.concat([Buffer.from(text, 'latin1'), Buffer.alloc(16)]);

describe('bank documents (QT-44.2 f, Đ2h)', () => {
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

  it('takes a document of 20 MB exactly, and refuses a larger one (E19, R14)', () => {
    expect(checkBankDocument(ascii('%PDF-1.7'), BANK_DOCUMENT_MAX_BYTES)).toBe('application/pdf');
    expect(checkBankDocument(ascii('%PDF-1.7'), BANK_DOCUMENT_MAX_BYTES + 1)).toBeNull();
  });
});
