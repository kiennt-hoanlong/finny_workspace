import { EApiErrorCode, EFiscalYearFileKind } from '@finny/shared';
import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { PrismaService } from '../../database/prisma.service';
import { FileStorageService } from '../../storage/file-storage.service';
import { FiscalYearFilesService } from './fiscal-year-files.service';

describe('FiscalYearFilesService', () => {
  const storedFile = { create: jest.fn(), updateMany: jest.fn() };
  const fiscalYear = { findFirst: jest.fn() };
  const storage = { save: jest.fn(), read: jest.fn() };
  const service = new FiscalYearFilesService(
    { storedFile, fiscalYear } as unknown as PrismaService,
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

  it('C1: attaching marks the file for good, only one the caller uploaded and nothing ever held', async () => {
    const tx = { storedFile } as unknown as Prisma.TransactionClient;
    storedFile.updateMany.mockResolvedValue({ count: 1 });

    await service.attach(tx, 'f-1', 'kt-1');

    const [[{ where, data }]] = storedFile.updateMany.mock.calls as [
      [{ where: Record<string, unknown>; data: { attachedAt: unknown } }],
    ];
    expect(where).toMatchObject({ id: 'f-1', uploadedById: 'kt-1', attachedAt: null });
    expect(data.attachedAt).toBeInstanceOf(Date);
  });

  it('C1: a file of someone else, or one a record held once, is not attached', async () => {
    const tx = { storedFile } as unknown as Prisma.TransactionClient;
    storedFile.updateMany.mockResolvedValue({ count: 0 });

    await expect(codeOf(service.attach(tx, 'f-1', 'kt-1'))).resolves.toBe(
      EApiErrorCode.FiscalYearFileNotAttachable,
    );
  });

  it('C4: reads a file through its year at the working company only', async () => {
    fiscalYear.findFirst.mockResolvedValue({
      taxNoticeFile: { storageKey: 'key-1', fileName: 'thong-bao.pdf', contentType: 'x/y' },
      fsFile: null,
    });
    storage.read.mockResolvedValue(Buffer.from('bytes'));

    const file = await service.read('hl', 'fy-1', EFiscalYearFileKind.TaxNotice);

    expect(file).toMatchObject({ fileName: 'thong-bao.pdf' });
    expect(fiscalYear.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'fy-1', companyId: 'hl' } }),
    );
    await expect(service.read('hl', 'fy-1', EFiscalYearFileKind.Statements)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('C4: a year of another company has no file to read', async () => {
    fiscalYear.findFirst.mockResolvedValue(null);

    await expect(service.read('hl', 'fy-md', EFiscalYearFileKind.TaxNotice)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(storage.read).not.toHaveBeenCalled();
  });
});
