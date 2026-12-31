import { EApiErrorCode } from '@finny/shared';
import { HttpStatus } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { BLANK_PDF } from '../../../../test/support/documents';
import { AppException } from '../../../common/exceptions/app.exception';
import { PrismaService } from '../../../database/prisma.service';
import type * as DocumentCheck from '../../../storage/document-check';
import { findDocumentRefusal } from '../../../storage/document-check';
import { BANK_DOCUMENT_FOLDER, FileStorageService } from '../../../storage/file-storage.service';
import { BankDocumentsService } from './bank-documents.service';

jest.mock('../../../storage/document-check', () => {
  const actual = jest.requireActual<typeof DocumentCheck>('../../../storage/document-check');
  return { ...actual, findDocumentRefusal: jest.fn(actual.findDocumentRefusal) };
});

const pdf = BLANK_PDF;

describe('BankDocumentsService', () => {
  const storedFile = { create: jest.fn() };
  const storage = { save: jest.fn() };
  const service = new BankDocumentsService(
    { storedFile } as unknown as PrismaService,
    storage as unknown as FileStorageService,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    storage.save.mockReset();
    storage.save.mockResolvedValue('key-1');
    storedFile.create.mockImplementation(({ data }: { data: Record<string, unknown> }) =>
      Promise.resolve({ id: 'doc-1', fileName: data.fileName, sizeBytes: data.sizeBytes }),
    );
  });

  const refusalOf = async (promise: Promise<unknown>): Promise<AppException | undefined> => {
    try {
      await promise;
      return undefined;
    } catch (error) {
      return error instanceof AppException ? error : undefined;
    }
  };
  const fieldCodeOf = async (promise: Promise<unknown>): Promise<string | undefined> =>
    (await refusalOf(promise))?.fieldErrors?.[0]?.code;

  it('keeps a PDF with the type read from its content and the name as typed (H52)', async () => {
    const name = Buffer.from('Giấy-xác-nhận-TK.pdf', 'utf8').toString('latin1');

    await expect(
      service.upload('qc-1', { originalname: name, size: pdf.length, buffer: pdf }),
    ).resolves.toEqual({
      storedFileId: 'doc-1',
      fileName: 'Giấy-xác-nhận-TK.pdf',
      byteSize: pdf.length,
      duplicateOf: null,
    });
    const [[{ data }]] = storedFile.create.mock.calls as [[{ data: Record<string, unknown> }]];
    expect(data).toMatchObject({ contentType: 'application/pdf', uploadedById: 'qc-1' });
    expect(storage.save).toHaveBeenCalledWith(pdf, BANK_DOCUMENT_FOLDER);
  });

  it('refuses a file renamed to .pdf, and keeps nothing (R50)', async () => {
    const docx = Buffer.from('PK\u0003\u0004 word document');

    await expect(
      fieldCodeOf(
        service.upload('qc-1', { originalname: 'a.pdf', size: docx.length, buffer: docx }),
      ),
    ).resolves.toBe(EApiErrorCode.BankDocumentInvalid);
    expect(storage.save).not.toHaveBeenCalled();
  });

  it('refuses a name that is not a PDF or a photo, whatever the content (R49)', async () => {
    await expect(
      fieldCodeOf(
        service.upload('qc-1', { originalname: 'a.docx', size: pdf.length, buffer: pdf }),
      ),
    ).resolves.toBe(EApiErrorCode.BankDocumentTypeInvalid);
    expect(storage.save).not.toHaveBeenCalled();
  });

  it('asks for a file when none came (R47)', async () => {
    await expect(fieldCodeOf(service.upload('qc-1', undefined))).resolves.toBe(
      EApiErrorCode.BankDocumentRequired,
    );
  });

  it('answers "not stored" when the storage fails, and writes no row (R51)', async () => {
    storage.save.mockRejectedValue(new Error('bucket unreachable'));

    const refusal = await refusalOf(
      service.upload('qc-1', { originalname: 'a.pdf', size: pdf.length, buffer: pdf }),
    );

    expect(refusal?.code).toBe(EApiErrorCode.UploadFileNotStored);
    expect(refusal?.getStatus()).toBe(HttpStatus.SERVICE_UNAVAILABLE);
    expect(storedFile.create).not.toHaveBeenCalled();
  });

  it('answers "not stored" when the file could not be checked, and keeps nothing (TASK-1492)', async () => {
    jest.mocked(findDocumentRefusal).mockRejectedValueOnce(new Error('Cannot find pdf.mjs'));

    const refusal = await refusalOf(
      service.upload('qc-1', { originalname: 'a.pdf', size: pdf.length, buffer: pdf }),
    );

    expect(refusal?.code).toBe(EApiErrorCode.UploadFileNotStored);
    expect(storage.save).not.toHaveBeenCalled();
  });

  describe('attaching a document to a request (R52)', () => {
    const tx = { storedFile: { findFirst: jest.fn(), updateMany: jest.fn() } };
    const client = tx as unknown as Prisma.TransactionClient;

    it('finds only a document the caller uploaded and no record ever took, without marking it', async () => {
      tx.storedFile.findFirst.mockResolvedValue({ id: 'doc-1', fileName: 'a.pdf' });

      await expect(service.findAttachable(client, 'doc-1', 'qc-1')).resolves.toEqual({
        id: 'doc-1',
        fileName: 'a.pdf',
      });
      const [[{ where }]] = tx.storedFile.findFirst.mock.calls as [
        [{ where: Record<string, unknown> }],
      ];
      expect(where).toMatchObject({ id: 'doc-1', uploadedById: 'qc-1', attachedAt: null });
      expect(tx.storedFile.updateMany).not.toHaveBeenCalled();
    });

    it('marks the document attached for good, so the 02:00 job never removes it', async () => {
      await service.markAttached(client, 'doc-1');

      const [[{ where, data }]] = tx.storedFile.updateMany.mock.calls as [
        [{ where: Record<string, unknown>; data: { attachedAt: unknown } }],
      ];
      expect(where).toMatchObject({ id: 'doc-1', attachedAt: null });
      expect(data.attachedAt).toBeInstanceOf(Date);
    });
  });
});
