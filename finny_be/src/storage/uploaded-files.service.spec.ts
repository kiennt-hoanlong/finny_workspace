import { createHash } from 'node:crypto';
import { EApiErrorCode, EStoredFilePurpose, UPLOAD_FILE_MAX_BYTES } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { AppException } from '../common/exceptions/app.exception';
import { PrismaService } from '../database/prisma.service';
import { FileStorageService } from './file-storage.service';
import { UploadedFilesService } from './uploaded-files.service';

describe('UploadedFilesService.upload (FIN-01 mục 6 dòng 4, FIN-02 4.16 3l, 3m)', () => {
  const storedFile = { create: jest.fn(), findFirst: jest.fn() };
  const storage = { save: jest.fn() };
  const service = new UploadedFilesService(
    { storedFile } as unknown as PrismaService,
    storage as unknown as FileStorageService,
  );
  const owner = {
    uploadedById: 'kt-1',
    companyId: 'co-hl',
    purpose: EStoredFilePurpose.CashSourceConfirmation,
  };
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
    storedFile.findFirst.mockResolvedValue(null);
  });

  it('E11: keeps exactly 20 MB under the name sent, never served as a page', async () => {
    const bytes = Buffer.alloc(UPLOAD_FILE_MAX_BYTES);
    await expect(service.upload(owner, { fileName: 'a.html', bytes })).resolves.toEqual({
      storedFileId: 'f-1',
      fileName: 'a.html',
      byteSize: UPLOAD_FILE_MAX_BYTES,
      duplicateOf: null,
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

  it('keeps the company, the purpose and the SHA-256 of the bytes (FIN-13 model)', async () => {
    const bytes = Buffer.from('%PDF-1.7 xác nhận');
    await service.upload(owner, { fileName: 'a.pdf', bytes });
    expect(storage.save).toHaveBeenCalledWith(bytes, EStoredFilePurpose.CashSourceConfirmation);
    expect(storedFile.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          companyId: 'co-hl',
          purpose: 'CASH_SOURCE_CONFIRMATION',
          contentHash: createHash('sha256').update(bytes).digest('hex'),
        }) as unknown,
      }),
    );
  });

  it('FIN-21 QT-16: names a file of the same content the company already keeps, and keeps both', async () => {
    storedFile.findFirst.mockResolvedValue({ id: 'f-0', fileName: 'cu.pdf' });
    const bytes = Buffer.from('%PDF-1.7 trùng');

    const uploaded = await service.upload(owner, { fileName: 'moi.pdf', bytes });

    expect(uploaded.duplicateOf).toEqual({ storedFileId: 'f-0', fileName: 'cu.pdf' });
    expect(storedFile.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          companyId: 'co-hl',
          contentHash: createHash('sha256').update(bytes).digest('hex'),
          id: { not: 'f-1' },
        },
      }),
    );
  });

  it('R34: one byte over 20 MB is refused by its code and nothing is kept', async () => {
    const bytes = Buffer.alloc(UPLOAD_FILE_MAX_BYTES + 1);
    await expect(codeOf(service.upload(owner, { fileName: 'a.pdf', bytes }))).resolves.toBe(
      EApiErrorCode.UploadFileTooLarge,
    );
    expect(storage.save).not.toHaveBeenCalled();
  });

  it('R35 (3m): a storage that fails is answered by its code and no row is written', async () => {
    storage.save.mockRejectedValue(new Error('disk full'));
    await expect(
      codeOf(service.upload(owner, { fileName: 'a.pdf', bytes: Buffer.from('x') })),
    ).resolves.toBe(EApiErrorCode.UploadFileNotStored);
    expect(storedFile.create).not.toHaveBeenCalled();
  });
});

describe('UploadedFilesService.attach (FIN-13 model: own file, own company, own purpose)', () => {
  const updateMany = jest.fn();
  const tx = { storedFile: { updateMany } } as unknown as Prisma.TransactionClient;
  const service = new UploadedFilesService(
    {} as unknown as PrismaService,
    {} as unknown as FileStorageService,
  );
  const owner = {
    uploadedById: 'kt-1',
    companyId: 'co-hl',
    purpose: EStoredFilePurpose.ApprovalEvidence,
  };

  beforeEach(() => {
    jest.resetAllMocks();
  });

  it('takes only files of the caller, the company and the purpose, never attached', async () => {
    updateMany.mockResolvedValue({ count: 2 });
    await expect(service.attach(tx, ['f-1', 'f-2'], owner)).resolves.toBe(true);
    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: { in: ['f-1', 'f-2'] },
          uploadedById: 'kt-1',
          companyId: 'co-hl',
          purpose: 'APPROVAL_EVIDENCE',
          attachedAt: null,
        }) as unknown,
      }),
    );
  });

  it('answers false when one of them is not taken', async () => {
    updateMany.mockResolvedValue({ count: 1 });
    await expect(service.attach(tx, ['f-1', 'f-2'], owner)).resolves.toBe(false);
  });
});

describe('UploadedFilesService.release', () => {
  const updateMany = jest.fn();
  const tx = { storedFile: { updateMany } } as unknown as Prisma.TransactionClient;
  const service = new UploadedFilesService({} as PrismaService, {} as FileStorageService);

  beforeEach(() => {
    jest.resetAllMocks();
  });

  it('H29, H30: gives back a file taken for a request no record holds, for the 02:00 job', async () => {
    await service.release(tx, ['f-1']);

    expect(updateMany).toHaveBeenCalledWith({
      where: expect.objectContaining({
        id: { in: ['f-1'] },
        fiscalYearStatements: { none: {} },
        replacedFileRecords: { none: {} },
      }) as unknown,
      data: { attachedAt: null },
    });
  });

  it('does nothing without files', async () => {
    await service.release(tx, []);

    expect(updateMany).not.toHaveBeenCalled();
  });
});
