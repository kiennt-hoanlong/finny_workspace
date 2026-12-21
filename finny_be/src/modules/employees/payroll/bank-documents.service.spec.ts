import { EApiErrorCode } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { AppException } from '../../../common/exceptions/app.exception';
import { IAuthUser } from '../../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../../database/prisma.service';
import { BANK_DOCUMENT_FOLDER, FileStorageService } from '../../../storage/file-storage.service';
import { BankDocumentsService } from './bank-documents.service';

const user = { id: 'hr-1' } as IAuthUser;
const pdf = Buffer.from('%PDF-1.7 bank document');

describe('BankDocumentsService', () => {
  const storedFile = { create: jest.fn() };
  const storage = { save: jest.fn() };
  const service = new BankDocumentsService(
    { storedFile } as unknown as PrismaService,
    storage as unknown as FileStorageService,
  );

  beforeEach(() => {
    jest.resetAllMocks();
    storage.save.mockResolvedValue('key-1');
    storedFile.create.mockImplementation(({ data }: { data: Record<string, unknown> }) =>
      Promise.resolve({ id: 'doc-1', fileName: data.fileName, sizeBytes: data.sizeBytes }),
    );
  });

  const fieldCodeOf = async (promise: Promise<unknown>): Promise<string | undefined> => {
    try {
      await promise;
      return undefined;
    } catch (error) {
      return error instanceof AppException ? error.fieldErrors?.[0]?.code : undefined;
    }
  };

  it('keeps a PDF with the type read from its content and the name as typed (H06)', async () => {
    const name = Buffer.from('Giấy-xác-nhận-TK.pdf', 'utf8').toString('latin1');

    await expect(
      service.upload(user, { originalname: name, size: pdf.length, buffer: pdf }),
    ).resolves.toEqual({
      id: 'doc-1',
      fileName: 'Giấy-xác-nhận-TK.pdf',
      sizeBytes: pdf.length,
    });
    const [[{ data }]] = storedFile.create.mock.calls as [[{ data: Record<string, unknown> }]];
    expect(data).toMatchObject({ contentType: 'application/pdf', uploadedById: 'hr-1' });
    expect(storage.save).toHaveBeenCalledWith(pdf, BANK_DOCUMENT_FOLDER);
  });

  it('refuses a file that is not a PDF or a photo, and keeps nothing (R14)', async () => {
    const docx = Buffer.from('PK\u0003\u0004 word document');

    await expect(
      fieldCodeOf(service.upload(user, { originalname: 'a.pdf', size: docx.length, buffer: docx })),
    ).resolves.toBe(EApiErrorCode.BankDocumentInvalid);
    expect(storage.save).not.toHaveBeenCalled();
  });

  it('asks for a file when none came (R14)', async () => {
    await expect(fieldCodeOf(service.upload(user, undefined))).resolves.toBe(
      EApiErrorCode.BankDocumentRequired,
    );
  });

  describe('findAttachable', () => {
    const tx = { storedFile: { findFirst: jest.fn(), updateMany: jest.fn() } };
    const attach = () =>
      service.findAttachable(
        tx as unknown as Prisma.TransactionClient,
        'doc-1',
        'hr-1',
        'documentId',
      );

    it('marks the document attached for good, so the 02:00 job never removes it', async () => {
      tx.storedFile.findFirst.mockResolvedValue({ id: 'doc-1', fileName: 'a.pdf' });

      await expect(attach()).resolves.toEqual({ id: 'doc-1', fileName: 'a.pdf' });
      const [[{ where, data }]] = tx.storedFile.updateMany.mock.calls as [
        [{ where: Record<string, unknown>; data: { attachedAt: unknown } }],
      ];
      expect(where).toMatchObject({ id: 'doc-1', uploadedById: 'hr-1', attachedAt: null });
      expect(data.attachedAt).toBeInstanceOf(Date);
    });

    it('refuses a document of someone else, or one a record took before', async () => {
      tx.storedFile.findFirst.mockResolvedValue(null);

      await expect(fieldCodeOf(attach())).resolves.toBe(EApiErrorCode.BankDocumentInvalid);
      expect(tx.storedFile.updateMany).not.toHaveBeenCalled();
    });
  });
});
