import { EApiErrorCode } from '@finny/shared';
import {
  BLANK_PDF,
  composeCompoundFile,
  composeWorkbookZip,
  composeXlsx,
} from '../../test/support/documents';
import { findXlsxRefusal } from './workbook-refusal';

const { UploadFileInvalid, UploadFileTypeNotAllowed, UploadWorkbookLocked } = EApiErrorCode;

describe('findXlsxRefusal (FIN-13 UC 4.16 and 4.17, 2a)', () => {
  it('lets an .xlsx file be read', async () => {
    expect(findXlsxRefusal('luong.xlsx', await composeXlsx())).toBeNull();
    expect(findXlsxRefusal('LUONG.XLSX', composeWorkbookZip('xlsx'))).toBeNull();
  });

  it.each(['luong.xls', 'luong.xlsm', 'luong.csv', 'luong.xlsx.exe', 'luong'])(
    'names the type of %s, whatever is in it',
    (name) => {
      expect(findXlsxRefusal(name, composeWorkbookZip('xlsx'))).toBe(UploadFileTypeNotAllowed);
    },
  );

  it.each<[string, bytes: Buffer]>([
    ['no bytes', Buffer.alloc(0)],
    ['another document', BLANK_PDF],
    ['a workbook with macros', composeWorkbookZip('xlsm')],
    ['an old workbook', composeCompoundFile('Workbook')],
    ['a Word file of before 2007', composeCompoundFile('WordDocument')],
    ['the first bytes of an old document', composeCompoundFile('Workbook').subarray(0, 8)],
  ])('does not take %s named .xlsx', (_case, bytes) => {
    expect(findXlsxRefusal('luong.xlsx', bytes)).toBe(UploadFileInvalid);
  });

  it('says that a password opens the file', () => {
    expect(findXlsxRefusal('luong.xlsx', composeCompoundFile('EncryptedPackage'))).toBe(
      UploadWorkbookLocked,
    );
  });
});
