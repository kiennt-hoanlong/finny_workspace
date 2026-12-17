import { BANK_DOCUMENT_MAX_BYTES } from '@finny/shared';
import { checkBankDocument } from './bank-document.rules';

const ascii = (text: string): Buffer =>
  Buffer.concat([Buffer.from(text, 'latin1'), Buffer.alloc(16)]);

describe('bank documents (QT-44.2 f, Đ2h)', () => {
  it('takes a document of 20 MB exactly, and refuses a larger one (E19, R14)', () => {
    expect(checkBankDocument(ascii('%PDF-1.7'), BANK_DOCUMENT_MAX_BYTES)).toBe('application/pdf');
    expect(checkBankDocument(ascii('%PDF-1.7'), BANK_DOCUMENT_MAX_BYTES + 1)).toBeNull();
  });

  it('refuses a file that is not a PDF or a photo (R14)', () => {
    expect(checkBankDocument(ascii('PK\u0003\u0004 word document'), 100)).toBeNull();
  });
});
