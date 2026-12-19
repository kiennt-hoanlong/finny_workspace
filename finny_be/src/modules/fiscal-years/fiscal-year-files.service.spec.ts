import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EFiscalYearFileKind,
  EPermissionAction,
  FISCAL_YEAR_FILE_MAX_BYTES,
} from '@finny/shared';
import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { FileStorageService } from '../../storage/file-storage.service';
import { PermissionsService } from '../access-control/permissions.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { FiscalYearFilesService } from './fiscal-year-files.service';

const user = { id: 'kt-1', activeCompanyId: 'hl' } as IAuthUser;
const context = {} as IAuditContext;
const PATH = '/api/v1/fiscal-years/files';
const cell = (action: EPermissionAction): string =>
  composePermissionCode(EAuditModule.Fin02, action);
const base64 = (bytes: Buffer): string => bytes.toString('base64');

describe('FiscalYearFilesService', () => {
  const storedFile = { create: jest.fn(), updateMany: jest.fn() };
  const fiscalYear = { findFirst: jest.fn() };
  const storage = { save: jest.fn(), read: jest.fn() };
  const permissions = { findHeld: jest.fn() };
  const auditLog = { recordRejection: jest.fn() };
  const service = new FiscalYearFilesService(
    { storedFile, fiscalYear } as unknown as PrismaService,
    storage as unknown as FileStorageService,
    permissions as unknown as PermissionsService,
    auditLog as unknown as AuditLogService,
  );
  const upload = (fileName: string, bytes: Buffer) =>
    service.upload(user, { fileName, contentBase64: base64(bytes) }, context, PATH);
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
    permissions.findHeld.mockResolvedValue([
      cell(EPermissionAction.View),
      cell(EPermissionAction.Update),
    ]);
    storage.save.mockResolvedValue('key-1');
    storedFile.create.mockImplementation(({ data }: { data: Record<string, unknown> }) =>
      Promise.resolve({ id: 'f-1', fileName: data.fileName, sizeBytes: data.sizeBytes }),
    );
  });

  it('H05: keeps a file of any type under the name sent, never served as a page', async () => {
    const bytes = Buffer.from('<html>thông báo</html>');

    await expect(upload('thong-bao.html', bytes)).resolves.toEqual({
      id: 'f-1',
      fileName: 'thong-bao.html',
      sizeBytes: bytes.length,
    });
    const [[{ data }]] = storedFile.create.mock.calls as [[{ data: Record<string, unknown> }]];
    expect(data).toMatchObject({
      storageKey: 'key-1',
      contentType: 'application/octet-stream',
      uploadedById: 'kt-1',
    });
  });

  it('E06: exactly 20 MB is kept', async () => {
    const bytes = Buffer.alloc(FISCAL_YEAR_FILE_MAX_BYTES);

    await expect(upload('a.pdf', bytes)).resolves.toMatchObject({
      sizeBytes: FISCAL_YEAR_FILE_MAX_BYTES,
    });
  });

  it('R10, R18 (5g, 3e): one byte over 20 MB is refused and nothing is kept', async () => {
    const bytes = Buffer.alloc(FISCAL_YEAR_FILE_MAX_BYTES + 1);

    await expect(codeOf(upload('a.pdf', bytes))).resolves.toBe(
      EApiErrorCode.FiscalYearFileTooLarge,
    );
    expect(storage.save).not.toHaveBeenCalled();
    expect(storedFile.create).not.toHaveBeenCalled();
  });

  it('R32: a file storage that fails passes its error on, and no row is written', async () => {
    storage.save.mockRejectedValue(new Error('EACCES: permission denied'));

    await expect(codeOf(upload('a.pdf', Buffer.from('x')))).resolves.toBe('OTHER');
    expect(storedFile.create).not.toHaveBeenCalled();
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

  it('R24: without Tạo or Sửa the upload is refused and logged as "Bị từ chối"', async () => {
    permissions.findHeld.mockResolvedValue([cell(EPermissionAction.View)]);

    await expect(codeOf(upload('a.pdf', Buffer.from('x')))).resolves.toBe(
      EApiErrorCode.PermissionDenied,
    );
    expect(auditLog.recordRejection).toHaveBeenCalledWith(
      context,
      expect.objectContaining({ path: PATH }),
    );
    expect(storage.save).not.toHaveBeenCalled();
  });
});
