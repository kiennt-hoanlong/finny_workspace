import { BANK_DOCUMENT_MAX_BYTES, EApiErrorCode } from '@finny/shared';
import { checkBankDocument } from './bank-document.rules';

const ascii = (text: string): Buffer =>
  Buffer.concat([Buffer.from(text, 'latin1'), Buffer.alloc(16)]);

const PDF = ascii('%PDF-1.7');
const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.alloc(16),
]);
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(16)]);

describe('bank documents (QT-44.2 f, Đ2h)', () => {
  it('takes a PDF, a JPG and a PNG whose content is what the name says', () => {
    expect(checkBankDocument('Giay-xac-nhan-TK.pdf', PDF, 100)).toEqual({
      contentType: 'application/pdf',
    });
    expect(checkBankDocument('anh.JPG', JPEG, 100)).toEqual({ contentType: 'image/jpeg' });
    expect(checkBankDocument('anh.jpeg', JPEG, 100)).toEqual({ contentType: 'image/jpeg' });
    expect(checkBankDocument('anh.png', PNG, 100)).toEqual({ contentType: 'image/png' });
  });

  it('takes a document of 20 MB exactly, and refuses a larger one (E49, R48)', () => {
    expect(checkBankDocument('a.pdf', PDF, BANK_DOCUMENT_MAX_BYTES)).toEqual({
      contentType: 'application/pdf',
    });
    expect(checkBankDocument('a.pdf', PDF, BANK_DOCUMENT_MAX_BYTES + 1)).toEqual({
      refusal: EApiErrorCode.UploadFileTooLarge,
    });
  });

  it('refuses a name that does not end in .pdf, .jpg, .jpeg or .png (R49)', () => {
    for (const name of ['giay-to.docx', 'giay-to', 'giay-to.pdf.exe', 'anh.webp']) {
      expect(checkBankDocument(name, PDF, 100)).toEqual({
        refusal: EApiErrorCode.BankDocumentTypeInvalid,
      });
    }
  });

  it('refuses a file whose content is not what its name says (R50, MSG-CHUNG-27)', () => {
    expect(checkBankDocument('giay-to.pdf', ascii('PK\u0003\u0004 word document'), 100)).toEqual({
      refusal: EApiErrorCode.BankDocumentInvalid,
    });
    expect(checkBankDocument('giay-to.pdf', PNG, 100)).toEqual({
      refusal: EApiErrorCode.BankDocumentInvalid,
    });
  });
});
