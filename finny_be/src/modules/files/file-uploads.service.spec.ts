import { EApiErrorCode, EAuditModule, EStoredFilePurpose } from '@finny/shared';
import { BadRequestException } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { UploadedFilesService } from '../../storage/uploaded-files.service';
import { PermissionsService } from '../access-control/permissions.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { FileUploadsService } from './file-uploads.service';

describe('FileUploadsService (FIN-13 model: a route a module, a purpose a route)', () => {
  const upload = jest.fn();
  const findHeld = jest.fn();
  const recordRejection = jest.fn();
  const service = new FileUploadsService(
    { upload } as unknown as UploadedFilesService,
    { findHeld } as unknown as PermissionsService,
    { recordRejection } as unknown as AuditLogService,
  );
  const user = { id: 'kt-1', activeCompanyId: 'co-hl' } as IAuthUser;
  const request = { context: {} as IAuditContext, path: '/api/v1/cash-sources/files' };
  const file = { originalname: 'a.pdf', buffer: Buffer.from('x'), size: 1 };
  const confirmation = {
    purpose: EStoredFilePurpose.CashSourceConfirmation,
    module: EAuditModule.Fin02,
  };

  beforeEach(() => {
    jest.resetAllMocks();
    upload.mockResolvedValue({ id: 'f-1', fileName: 'a.pdf', sizeBytes: 1 });
  });

  it('keeps the file for the working company and the purpose of the route', async () => {
    findHeld.mockResolvedValue(['FIN-02.view', 'FIN-02.create']);
    await service.upload(user, file, confirmation, request);
    expect(upload).toHaveBeenCalledWith(
      { uploadedById: 'kt-1', companyId: 'co-hl', purpose: 'CASH_SOURCE_CONFIRMATION' },
      { fileName: 'a.pdf', bytes: Buffer.from('x') },
    );
  });

  it('takes Sửa as well as Tạo on the module', async () => {
    findHeld.mockResolvedValue(['FIN-02.view', 'FIN-02.update']);
    await expect(service.upload(user, file, confirmation, request)).resolves.toBeDefined();
  });

  it('R24: refuses a viewer of the module, logs it, and keeps nothing', async () => {
    findHeld.mockResolvedValue(['FIN-02.view']);
    const refusal = await service
      .upload(user, file, confirmation, request)
      .catch((e: unknown) => e);
    expect(refusal instanceof AppException && refusal.code).toBe(EApiErrorCode.PermissionDenied);
    expect(recordRejection).toHaveBeenCalledTimes(1);
    expect(upload).not.toHaveBeenCalled();
  });

  it('R25, R26: a form that takes documents refuses any other file, and keeps nothing', async () => {
    findHeld.mockResolvedValue(['FIN-02.view', 'FIN-02.create']);
    const document = { ...confirmation, isDocument: true };
    const refuse = (originalname: string) =>
      service
        .upload(user, { ...file, originalname }, document, request)
        .catch((error: unknown) => error);

    expect(await refuse('bang-ke.docx')).toMatchObject({
      status: 400,
      code: EApiErrorCode.UploadFileTypeNotAllowed,
      mentions: ['bang-ke.docx'],
    });
    expect(await refuse('a.pdf')).toMatchObject({
      status: 400,
      code: EApiErrorCode.UploadFileInvalid,
    });
    expect(upload).not.toHaveBeenCalled();
  });

  it('asks no cell for a request to the CEO: the send route checks the module', async () => {
    await service.upload(
      user,
      file,
      { purpose: EStoredFilePurpose.ApprovalEvidence, module: null },
      request,
    );
    expect(findHeld).not.toHaveBeenCalled();
  });

  it('refuses a request without a file, or a file sent without a name', async () => {
    findHeld.mockResolvedValue(['FIN-02.view', 'FIN-02.create']);
    const refusals = await Promise.all([
      service.upload(user, undefined, confirmation, request).catch((e: unknown) => e),
      service
        .upload(user, { ...file, originalname: '' }, confirmation, request)
        .catch((e: unknown) => e),
    ]);
    expect(refusals.map((refusal) => refusal instanceof BadRequestException)).toEqual([true, true]);
    expect(upload).not.toHaveBeenCalled();
  });
});
