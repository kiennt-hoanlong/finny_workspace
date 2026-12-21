import { EApiErrorCode, UPLOAD_FILE_MAX_BYTES } from '@finny/shared';

import { ApiError } from '@/lib';

import { getUploadRefusal, isFileTooLarge } from './upload-rules';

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
});
