import { BANK_DOCUMENT_MAX_BYTES, EApiErrorCode } from '@finny/shared';
import {
  BLANK_PDF,
  OPEN_PASSWORD_PDF,
  OWNER_PASSWORD_PDF,
  PIXEL_JPEG,
  PIXEL_PNG,
} from '../../../../test/support/documents';
import { checkBankDocument } from './bank-document.rules';

describe('bank documents (QT-44.2 f, Đ2h)', () => {
  it.each([
    ['Giay-xac-nhan-TK.pdf', BLANK_PDF, 'application/pdf'],
    ['chi-chu-tep-sua-duoc.pdf', OWNER_PASSWORD_PDF, 'application/pdf'],
    ['anh.JPG', PIXEL_JPEG, 'image/jpeg'],
    ['anh.jpeg', PIXEL_JPEG, 'image/jpeg'],
    ['anh.png', PIXEL_PNG, 'image/png'],
  ])('takes %s, whose content is what the name says', async (name, bytes, contentType) => {
    expect(await checkBankDocument(name, bytes, bytes.length)).toEqual({ contentType });
  });

  it('takes a document of 20 MB exactly, and refuses a larger one (E49, R48)', async () => {
    expect(await checkBankDocument('a.pdf', BLANK_PDF, BANK_DOCUMENT_MAX_BYTES)).toEqual({
      contentType: 'application/pdf',
    });
    expect(await checkBankDocument('a.pdf', BLANK_PDF, BANK_DOCUMENT_MAX_BYTES + 1)).toEqual({
      refusal: EApiErrorCode.UploadFileTooLarge,
    });
  });

  it.each(['giay-to.docx', 'giay-to', 'giay-to.pdf.exe', 'anh.webp'])(
    'refuses %s, which does not end in .pdf, .jpg, .jpeg or .png (R49)',
    async (name) => {
      expect(await checkBankDocument(name, BLANK_PDF, BLANK_PDF.length)).toEqual({
        refusal: EApiErrorCode.BankDocumentTypeInvalid,
      });
    },
  );

  it.each([
    ['a Word file named PDF (R50)', 'a.pdf', Buffer.from('PK\u0003\u0004 word document')],
    ['a PNG named PDF (R50)', 'a.pdf', PIXEL_PNG],
    ['a PDF that asks for a password (TASK-1492, R132)', 'a.pdf', OPEN_PASSWORD_PDF],
    ['a PDF cut short (R133)', 'a.pdf', BLANK_PDF.subarray(0, BLANK_PDF.length - 8)],
    ['a photo cut short (R133)', 'a.jpg', PIXEL_JPEG.subarray(0, PIXEL_JPEG.length - 2)],
  ])('refuses %s (MSG-CHUNG-27)', async (_case, name, bytes) => {
    expect(await checkBankDocument(name, bytes, bytes.length)).toEqual({
      refusal: EApiErrorCode.BankDocumentInvalid,
    });
  });
});
