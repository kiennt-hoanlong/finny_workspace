import { EApiErrorCode, UPLOAD_FILE_MAX_BYTES } from '@finny/shared';

import { ApiError, NetworkError } from '@/lib';

import {
  findFileRefusal,
  findWorkbookRefusal,
  getLostFile,
  getUploadRefusal,
  isDocumentFile,
  isDocumentOrWorkbookFile,
  isFileTooLarge,
  UploadConnectionLostError,
} from './upload-rules';

const sized = (size: number): File => {
  const file = new File(['x'], 'bctc.pdf');
  Object.defineProperty(file, 'size', { value: size });
  return file;
};

describe('isFileTooLarge (FIN-01 mục 6 dòng 4)', () => {
  it('takes 20 MB, not one byte more', () => {
    expect(isFileTooLarge(sized(UPLOAD_FILE_MAX_BYTES))).toBe(false);
    expect(isFileTooLarge(sized(UPLOAD_FILE_MAX_BYTES + 1))).toBe(true);
  });
});

describe('isDocumentFile (FIN-02 mục 2.3 dòng 17)', () => {
  it.each(['a.pdf', 'HOP-DONG.PDF', 'anh.JPG', 'anh.jpeg', 'anh.png'])('takes %s', (name) => {
    expect(isDocumentFile(new File(['x'], name))).toBe(true);
  });

  it.each(['bang-ke.docx', 'anh.webp', 'hop-dong', 'pdf', 'a.pdf.exe'])('not %s', (name) => {
    expect(isDocumentFile(new File(['x'], name))).toBe(false);
  });
});

describe('isDocumentOrWorkbookFile (FIN-13 Bảng 4.13, "Tệp đính kèm")', () => {
  it.each(['a.pdf', 'anh.JPG', 'sao-ke.xlsx', 'SAO-KE.XLS'])('takes %s', (name) => {
    expect(isDocumentOrWorkbookFile(new File(['x'], name))).toBe(true);
  });

  it.each(['bien-ban.docx', 'sao-ke.csv', 'sao-ke.xlsm', 'xls'])('not %s', (name) => {
    expect(isDocumentOrWorkbookFile(new File(['x'], name))).toBe(false);
  });
});

describe('findFileRefusal', () => {
  const invalid = new ApiError(400, 'x', {
    code: EApiErrorCode.UploadFileInvalid,
    mentions: ['a.pdf'],
  });

  it('is about the field that holds the file refused, no other', () => {
    expect(findFileRefusal(invalid, new File(['x'], 'a.pdf'))).toBe(
      EApiErrorCode.UploadFileInvalid,
    );
    expect(findFileRefusal(invalid, new File(['x'], 'b.pdf'))).toBeNull();
    expect(findFileRefusal(invalid, null)).toBeNull();
  });

  it('is not about a file the store did not keep', () => {
    const notStored = new ApiError(503, 'x', { code: EApiErrorCode.UploadFileNotStored });
    expect(findFileRefusal(notStored, new File(['x'], 'a.pdf'))).toBeNull();
  });
});

describe('findWorkbookRefusal (FIN-13 UC 4.16 and 4.17, 2a)', () => {
  it.each([
    [EApiErrorCode.UploadWorkbookUnreadable, EApiErrorCode.UploadWorkbookUnreadable],
    [EApiErrorCode.UploadWorkbookTooHeavy, EApiErrorCode.UploadWorkbookTooHeavy],
    [EApiErrorCode.UploadWorkbookLocked, EApiErrorCode.UploadWorkbookLocked],
    // Not a sound workbook: it goes by the sentence of any file (MSG-CHUNG-27).
    [EApiErrorCode.UploadFileInvalid, null],
  ])('makes of %s: %s', (code, refusal) => {
    expect(findWorkbookRefusal(new ApiError(400, 'x', { code }))).toBe(refusal);
  });

  it('is about no failure without an answer', () => {
    expect(findWorkbookRefusal(new NetworkError(new TypeError('x')))).toBeNull();
    expect(findWorkbookRefusal(null)).toBeNull();
  });
});

describe('getUploadRefusal', () => {
  it('tells a file too large, with its name, from a file the store did not keep', () => {
    const tooLarge = new ApiError(413, 'Too large', {
      code: EApiErrorCode.UploadFileTooLarge,
      mentions: ['bctc.pdf'],
    });
    const notStored = new ApiError(503, 'Not stored', { code: EApiErrorCode.UploadFileNotStored });
    expect(getUploadRefusal(tooLarge)).toEqual({ kind: 'tooLarge', fileName: 'bctc.pdf' });
    expect(getUploadRefusal(notStored)).toEqual({ kind: 'notStored', fileName: null });
    expect(getUploadRefusal(new Error('other'))).toBeNull();
  });

  it('tells an upload whose connection was lost from a save whose connection was', () => {
    const file = new File(['x'], 'bctc.pdf');
    const lost = new UploadConnectionLostError(file, new NetworkError());

    expect(getUploadRefusal(lost)).toEqual({ kind: 'connectionLost', fileName: 'bctc.pdf' });
    expect(getLostFile(lost)).toBe(file);
    expect(getUploadRefusal(new NetworkError())).toBeNull();
    expect(getLostFile(new NetworkError())).toBeNull();
  });
});
