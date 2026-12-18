import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { FileStorageService } from '../../storage/file-storage.service';
import { CompanyEvidenceFilesService } from './company-evidence-files.service';

const COMPANY_ID = 'company-mdr';
const EVIDENCE_ID = 'evidence-2028';
const FILE_KEY = '7d0c5a5e-0d8e-4a8a-9b3c-0f5c2f1d6e11';
const PDF = Buffer.concat([Buffer.from('%PDF-1.7', 'latin1'), Buffer.alloc(16)]);

describe('CompanyEvidenceFilesService (QT-36c f)', () => {
  const prisma = { companyDualRoleEvidence: { findFirst: jest.fn() } };
  const storage = { read: jest.fn() };
  const service = new CompanyEvidenceFilesService(
    prisma as unknown as PrismaService,
    storage as unknown as FileStorageService,
  );

  beforeEach(() => {
    jest.resetAllMocks();
  });

  it('answers the bytes, the name and the type read from the content', async () => {
    prisma.companyDualRoleEvidence.findFirst.mockResolvedValue({
      fileKey: FILE_KEY,
      fileName: 'Xac-nhan-sieu-nho-2028.pdf',
    });
    storage.read.mockResolvedValue(PDF);

    await expect(service.open(COMPANY_ID, EVIDENCE_ID)).resolves.toEqual({
      bytes: PDF,
      fileName: 'Xac-nhan-sieu-nho-2028.pdf',
      contentType: 'application/pdf',
    });
  });

  it('looks the file up within the company and reads it by its storage key', async () => {
    prisma.companyDualRoleEvidence.findFirst.mockResolvedValue({
      fileKey: FILE_KEY,
      fileName: 'a.pdf',
    });
    storage.read.mockResolvedValue(PDF);

    await service.open(COMPANY_ID, EVIDENCE_ID);

    expect(prisma.companyDualRoleEvidence.findFirst).toHaveBeenCalledWith({
      where: { id: EVIDENCE_ID, companyId: COMPANY_ID },
      select: { fileKey: true, fileName: true },
    });
    expect(storage.read).toHaveBeenCalledWith(FILE_KEY);
  });

  it('serves bytes it cannot recognise as a plain download', async () => {
    prisma.companyDualRoleEvidence.findFirst.mockResolvedValue({
      fileKey: FILE_KEY,
      fileName: 'a.bin',
    });
    storage.read.mockResolvedValue(Buffer.from('not a document'));

    await expect(service.open(COMPANY_ID, EVIDENCE_ID)).resolves.toMatchObject({
      contentType: 'application/octet-stream',
    });
  });

  it('refuses with 404 a file of another company, or none at all, without reading storage', async () => {
    prisma.companyDualRoleEvidence.findFirst.mockResolvedValue(null);

    await expect(service.open(COMPANY_ID, EVIDENCE_ID)).rejects.toBeInstanceOf(NotFoundException);
    expect(storage.read).not.toHaveBeenCalled();
  });
});
