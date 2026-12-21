import { EFiscalYearFileKind } from '@finny/shared';
import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { FileStorageService } from '../../storage/file-storage.service';
import { FiscalYearFilesService } from './fiscal-year-files.service';

describe('FiscalYearFilesService', () => {
  const storedFile = { create: jest.fn() };
  const fiscalYear = { findFirst: jest.fn() };
  const storage = { save: jest.fn(), read: jest.fn() };
  const service = new FiscalYearFilesService(
    { storedFile, fiscalYear } as unknown as PrismaService,
    storage as unknown as FileStorageService,
  );
  beforeEach(() => {
    jest.resetAllMocks();
    storage.save.mockResolvedValue('key-1');
    storedFile.create.mockImplementation(({ data }: { data: Record<string, unknown> }) =>
      Promise.resolve({ id: 'f-1', fileName: data.fileName, sizeBytes: data.sizeBytes }),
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
