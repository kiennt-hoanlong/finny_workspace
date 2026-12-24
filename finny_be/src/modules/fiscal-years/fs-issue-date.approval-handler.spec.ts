import {
  EApiErrorCode,
  EApprovalRequestKind,
  EApprovalTargetType,
  EAuditAction,
  EPermissionAction,
} from '@finny/shared';
import { Prisma, ReplacedFileOwnerType } from '@prisma/client';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { UploadedFilesService } from '../../storage/uploaded-files.service';
import { ApprovalHandlerRegistry, IStoredApproval } from '../approvals/approval-handlers';
import { AuditLogService } from '../audit-log/audit-log.service';
import { FsIssueDateApprovalHandler } from './fs-issue-date.approval-handler';

const day = (value: string): Date => new Date(`${value}T00:00:00Z`);

const request: IStoredApproval = {
  id: 'r-1',
  kind: EApprovalRequestKind.FsIssueDateChange,
  companyId: 'hl',
  targetType: EApprovalTargetType.FiscalYear,
  targetKey: 'fy-2025',
  data: { fsIssuedOn: '2026-04-05', fsFileId: 'file-2' },
  requesterId: 'ktt',
  decidedById: 'tgd',
  decidedAt: null,
};

describe('FsIssueDateApprovalHandler (UC 4.3 ngoại lệ 3c, QT-87 c)', () => {
  const tx = {
    fiscalYear: { findFirst: jest.fn(), update: jest.fn() },
    replacedFile: { create: jest.fn() },
    storedFile: { count: jest.fn() },
  };
  const files = { release: jest.fn() };
  const client = tx as unknown as Prisma.TransactionClient;
  const auditLog = { record: jest.fn() };
  const registry = new ApprovalHandlerRegistry();
  new FsIssueDateApprovalHandler(
    registry,
    auditLog as unknown as AuditLogService,
    files as unknown as UploadedFilesService,
  ).onModuleInit();
  const handler = registry.get(EApprovalRequestKind.FsIssueDateChange);

  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers({ now: new Date('2026-12-17T03:00:00Z'), doNotFake: ['nextTick'] });
    tx.storedFile.count.mockResolvedValue(1);
    tx.fiscalYear.findFirst.mockResolvedValue({
      id: 'fy-2025',
      companyId: 'hl',
      endDate: day('2025-12-31'),
      fsIssuedOn: day('2026-03-30'),
      fsFileId: 'file-1',
    });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('6a: the requester must still hold "Sửa" on FIN-02', () => {
    expect(handler.requiredAction).toBe(EPermissionAction.Update);
  });

  it('3a again on confirmation: the new date still after the end of the year', async () => {
    await expect(handler.recheck(client, request)).resolves.toBeNull();
    tx.fiscalYear.findFirst.mockResolvedValue({
      id: 'fy-2025',
      companyId: 'hl',
      endDate: day('2026-12-31'),
      fsIssuedOn: day('2026-03-30'),
      fsFileId: 'file-1',
    });

    const refusal = await handler.recheck(client, request);

    expect(refusal?.code).toBe(EApiErrorCode.FsIssuedOnInvalid);
  });

  it('H28: confirmed, the year takes the new date and file; the old file is kept as replaced', async () => {
    await expect(handler.apply(client, request, {} as IAuditContext)).resolves.toEqual([]);

    expect(tx.fiscalYear.update).toHaveBeenCalledWith({
      where: { id: 'fy-2025' },
      data: { fsIssuedOn: day('2026-04-05'), fsFileId: 'file-2' },
    });
    expect(tx.replacedFile.create).toHaveBeenCalledWith({
      data: {
        ownerType: ReplacedFileOwnerType.FISCAL_YEAR,
        ownerId: 'fy-2025',
        fileId: 'file-1',
        replacedById: 'ktt',
      },
    });
    expect(auditLog.record).toHaveBeenCalledWith(
      tx,
      {},
      expect.objectContaining({
        action: EAuditAction.Update,
        before: { fsIssuedOn: '2026-03-30', fsFileId: 'file-1' },
        after: { fsIssuedOn: '2026-04-05', fsFileId: 'file-2' },
      }),
    );
  });

  it('a date changed alone keeps the file, nothing replaced', async () => {
    await handler.apply(
      client,
      { ...request, data: { fsIssuedOn: '2026-04-05', fsFileId: 'file-1' } },
      {} as IAuditContext,
    );

    expect(tx.replacedFile.create).not.toHaveBeenCalled();
  });

  it('H29, H30: refused or withdrawn, the year is left alone and the new file is given back', async () => {
    await handler.discard(client, request, {} as IAuditContext);

    expect(tx.fiscalYear.update).not.toHaveBeenCalled();
    expect(files.release).toHaveBeenCalledWith(tx, ['file-2']);
  });

  it('a request that only changed the date gives back nothing: the year still holds its file', async () => {
    await handler.discard(
      client,
      { ...request, data: { fsIssuedOn: '2026-04-05', fsFileId: 'file-1' } },
      {} as IAuditContext,
    );

    expect(files.release).toHaveBeenCalledWith(tx, []);
  });

  it('the detail shows the new file while it is kept, and opens the year', async () => {
    await expect(handler.findFileIds(client, request)).resolves.toEqual(['file-2']);
    tx.storedFile.count.mockResolvedValue(0);
    await expect(handler.findFileIds(client, request)).resolves.toEqual([]);
    await expect(handler.findTargetId(client, request)).resolves.toBe('fy-2025');
  });
});
