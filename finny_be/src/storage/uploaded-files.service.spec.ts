import { EApiErrorCode, UPLOAD_FILE_MAX_BYTES } from '@finny/shared';
import { AppException } from '../common/exceptions/app.exception';
import { PrismaService } from '../database/prisma.service';
import { FileStorageService } from './file-storage.service';
import { UploadedFilesService } from './uploaded-files.service';

describe('UploadedFilesService.upload (FIN-01 mục 6 dòng 4, FIN-02 4.16 3l, 3m)', () => {
  const storedFile = { create: jest.fn() };
  const storage = { save: jest.fn() };
  const service = new UploadedFilesService(
    { storedFile } as unknown as PrismaService,
    storage as unknown as FileStorageService,
  );
  const codeOf = async (promise: Promise<unknown>): Promise<string | undefined> => {
    try {
      await promise;
      return undefined;
    } catch (error) {
      return error instanceof AppException ? error.code : 'OTHER';
    }
  };

  beforeEach(() => {
    jest.resetAllMocks();
    storage.save.mockResolvedValue('key-1');
    storedFile.create.mockImplementation(({ data }: { data: Record<string, unknown> }) =>
      Promise.resolve({ id: 'f-1', fileName: data.fileName, sizeBytes: data.sizeBytes }),
    );
  });

  it('E11: keeps exactly 20 MB under the name sent, never served as a page', async () => {
    const bytes = Buffer.alloc(UPLOAD_FILE_MAX_BYTES);
    await expect(service.upload('kt-1', { fileName: 'a.html', bytes })).resolves.toEqual({
      id: 'f-1',
      fileName: 'a.html',
      sizeBytes: UPLOAD_FILE_MAX_BYTES,
    });
    expect(storedFile.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          contentType: 'application/octet-stream',
          uploadedById: 'kt-1',
        }) as unknown,
      }),
    );
  });

  it('R34: one byte over 20 MB is refused by its code and nothing is kept', async () => {
    const bytes = Buffer.alloc(UPLOAD_FILE_MAX_BYTES + 1);
    await expect(codeOf(service.upload('kt-1', { fileName: 'a.pdf', bytes }))).resolves.toBe(
      EApiErrorCode.UploadFileTooLarge,
    );
    expect(storage.save).not.toHaveBeenCalled();
  });

  it('R35 (3m): a storage that fails is answered by its code and no row is written', async () => {
    storage.save.mockRejectedValue(new Error('disk full'));
    await expect(
      codeOf(service.upload('kt-1', { fileName: 'a.pdf', bytes: Buffer.from('x') })),
    ).resolves.toBe(EApiErrorCode.UploadFileNotStored);
    expect(storedFile.create).not.toHaveBeenCalled();
  });
});
