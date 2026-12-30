import { EApiErrorCode, EStoredFilePurpose } from '@finny/shared';
import { Logger } from '@nestjs/common';
import { composeCompoundFile } from '../../../test/support/documents';
import { composeRawWorkbook } from '../../../test/support/workbooks';
import { readWorkbook } from '../../storage/workbook-reader';
import { IMPORT_HEADER, importCells, importSheet } from '../../testing/entry-import.fixtures';
import { EntryImportFileService } from './entry-import-file.service';

jest.mock('../../storage/workbook-reader');

const OWNER = { uploadedById: 'user-1', companyId: 'company-1' };
const CHECK = { id: 'file-1', fileName: 'so-nhat-ky.xlsx' };
const BYTES = composeRawWorkbook('');

const upload = {
  originalname: CHECK.fileName,
  size: BYTES.length,
  buffer: BYTES,
};

describe('EntryImportFileService', () => {
  const files = { upload: jest.fn(), read: jest.fn() };
  const service = new EntryImportFileService({} as never, files as never);

  beforeEach(() => {
    jest.resetAllMocks();
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    files.upload.mockResolvedValue({ storedFileId: CHECK.id });
    files.read.mockResolvedValue({ bytes: BYTES });
  });

  it('keeps a file whose rows can be read', async () => {
    jest
      .mocked(readWorkbook)
      .mockResolvedValue({ sheets: [importSheet([IMPORT_HEADER, importCells()])], refusal: null });

    expect(await service.keep(OWNER, upload)).toEqual(CHECK);
    expect(files.upload).toHaveBeenCalledWith(
      { ...OWNER, purpose: EStoredFilePurpose.EntryImport },
      { fileName: CHECK.fileName, bytes: BYTES },
    );
  });

  it.each([
    ['UNREADABLE', EApiErrorCode.UploadWorkbookUnreadable],
    ['TOO_HEAVY', EApiErrorCode.UploadWorkbookTooHeavy],
  ] as const)('refuses one the reader finds %s, and says so (2a)', async (refusal, code) => {
    jest.mocked(readWorkbook).mockResolvedValue({ sheets: null, refusal });

    await expect(service.keep(OWNER, upload)).rejects.toMatchObject({ status: 400, code });
    expect(files.upload).not.toHaveBeenCalled();
  });

  it('refuses one a password opens without reading it', async () => {
    const buffer = composeCompoundFile('EncryptedPackage');

    await expect(
      service.keep(OWNER, { ...upload, size: buffer.length, buffer }),
    ).rejects.toMatchObject({ status: 400, code: EApiErrorCode.UploadWorkbookLocked });
    expect(readWorkbook).not.toHaveBeenCalled();
  });

  it('says nothing of a file it could not look at, but that it was not kept', async () => {
    jest.mocked(readWorkbook).mockRejectedValue(new Error('the reader is broken'));

    await expect(service.keep(OWNER, upload)).rejects.toMatchObject({
      status: 503,
      code: EApiErrorCode.UploadFileNotStored,
    });
    expect(files.upload).not.toHaveBeenCalled();
  });

  it.each([
    ['could not be looked at', () => Promise.reject(new Error('the reader is busy'))],
    [
      'took too long this time',
      () => Promise.resolve({ sheets: null, refusal: 'TOO_HEAVY' as const }),
    ],
  ])('says of a file kept that it cannot be read now, when it %s', async (_why, answer) => {
    jest.mocked(readWorkbook).mockImplementation(answer);

    await expect(service.readRows(CHECK)).rejects.toMatchObject({ status: 503 });
  });
});
