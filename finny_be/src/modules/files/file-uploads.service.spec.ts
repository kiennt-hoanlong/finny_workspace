import { EApiErrorCode, EAuditModule, EStoredFilePurpose } from '@finny/shared';
import { BadRequestException, Logger } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { findDocumentRefusal } from '../../storage/document-check';
import { UploadedFilesService } from '../../storage/uploaded-files.service';
import { PermissionsService } from '../access-control/permissions.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { FileUploadsService } from './file-uploads.service';

jest.mock('../../storage/document-check');

const { UploadFileInvalid, UploadFileTypeNotAllowed } = EApiErrorCode;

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
    jest.mocked(findDocumentRefusal).mockResolvedValue(null);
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
    const refuse = (code: typeof UploadFileInvalid | typeof UploadFileTypeNotAllowed) => {
      jest.mocked(findDocumentRefusal).mockResolvedValueOnce(code);
      return service.upload(user, file, document, request).catch((error: unknown) => error);
    };

    expect(await refuse(UploadFileTypeNotAllowed)).toMatchObject({
      status: 400,
      code: UploadFileTypeNotAllowed,
      mentions: ['a.pdf'],
    });
    expect(await refuse(UploadFileInvalid)).toMatchObject({ status: 400, code: UploadFileInvalid });
    expect(findDocumentRefusal).toHaveBeenLastCalledWith('a.pdf', file.buffer, document);
    expect(upload).not.toHaveBeenCalled();
  });

  it('a form that takes workbooks too says so to the check (FIN-13 UC 4.13)', async () => {
    const evidence = {
      purpose: EStoredFilePurpose.ReconciliationEvidence,
      module: null,
      isDocument: true,
      takesWorkbooks: true,
    };
    await service.upload(user, file, evidence, request);
    expect(findDocumentRefusal).toHaveBeenCalledWith(
      'a.pdf',
      file.buffer,
      expect.objectContaining({ takesWorkbooks: true }),
    );
    expect(upload).toHaveBeenCalledTimes(1);
  });

  it('a file that could not be checked is not kept, and the reason stays here', async () => {
    findHeld.mockResolvedValue(['FIN-02.view', 'FIN-02.create']);
    jest.mocked(findDocumentRefusal).mockRejectedValueOnce(new Error('Cannot find pdf.mjs'));
    const logged = jest.spyOn(Logger.prototype, 'error').mockReturnValue();

    const failure: unknown = await service
      .upload(user, file, { ...confirmation, isDocument: true }, request)
      .catch((error: unknown) => error);

    expect(failure).toMatchObject({ status: 503, code: EApiErrorCode.UploadFileNotStored });
    expect(String(failure)).not.toContain('pdf.mjs');
    expect(logged).toHaveBeenCalledTimes(1);
    expect(upload).not.toHaveBeenCalled();
    logged.mockRestore();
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
