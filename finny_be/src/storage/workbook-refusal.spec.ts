import { EApiErrorCode } from '@finny/shared';
import {
  BLANK_PDF,
  composeCompoundFile,
  composeWorkbookZip,
  composeXlsx,
} from '../../test/support/documents';
import { readWorkbook } from './workbook-reader';
import { findXlsxRefusal, readSentWorkbook } from './workbook-refusal';

jest.mock('./workbook-reader');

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

describe('readSentWorkbook', () => {
  const LIMITS = { maxFilledRows: 10 };
  const sent = { fileName: 'luong.xlsx', bytes: composeWorkbookZip('xlsx') };

  beforeEach(() => jest.resetAllMocks());

  it('answers what the reader found', async () => {
    const reading = { sheets: [{ name: 'T7', filledRowCount: 1, rows: [['a']] }], refusal: null };
    jest.mocked(readWorkbook).mockResolvedValue(reading);

    expect(await readSentWorkbook(sent, LIMITS)).toEqual(reading);
    expect(readWorkbook).toHaveBeenCalledWith(sent.bytes, LIMITS);
  });

  it.each([
    ['UNREADABLE', EApiErrorCode.UploadWorkbookUnreadable],
    ['TOO_HEAVY', EApiErrorCode.UploadWorkbookTooHeavy],
  ] as const)('says why the reader gave nothing: %s', async (refusal, code) => {
    jest.mocked(readWorkbook).mockResolvedValue({ sheets: null, refusal });

    expect(await readSentWorkbook(sent, LIMITS)).toEqual({ sheets: null, refusal: code });
  });

  it('reads nothing of a file refused by its name or its first bytes', async () => {
    expect(await readSentWorkbook({ ...sent, fileName: 'luong.xls' }, LIMITS)).toEqual({
      sheets: null,
      refusal: UploadFileTypeNotAllowed,
    });
    expect(readWorkbook).not.toHaveBeenCalled();
  });

  it('lets the failure of the reader itself through, which says nothing of the file', async () => {
    jest.mocked(readWorkbook).mockRejectedValue(new Error('the reader is broken'));

    await expect(readSentWorkbook(sent, LIMITS)).rejects.toThrow('the reader is broken');
  });
});
