import {
  EApiErrorCode,
  EApprovalRequestKind,
  EApprovalRequestStatus,
  EApprovalTargetType,
  ECompanyRole,
  EPermissionAction,
} from '@finny/shared';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { UploadedFilesService } from '../../storage/uploaded-files.service';
import { PermissionsService } from '../access-control/permissions.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { LoginAttemptsService } from '../auth/login-attempts.service';
import { ControlSettingValuesService } from '../control-settings/control-setting-values.service';
import { NotificationsService } from '../notifications/notifications.service';
import { ApprovalHandlerRegistry } from './approval-handlers';
import { ApprovalsService } from './approvals.service';

const context = {} as IAuditContext;
const tgd = { id: 'tgd', activeCompanyId: 'hl' } as IAuthUser;

const requestRow = (overrides: Partial<Record<string, unknown>> = {}) => ({
  id: 'r-1',
  companyId: 'hl',
  company: { id: 'hl', code: 'HL', name: 'Hoàn Long', status: 'ACTIVE' },
  kind: EApprovalRequestKind.PeriodReopen,
  targetType: EApprovalTargetType.AccountingPeriod,
  targetKey: 'p-12',
  summary: '12/2025',
  changes: { items: [], data: {}, requesterRole: ECompanyRole.ChiefAccountant },
  reason: 'Nộp lại báo cáo',
  evidenceFileIds: [],
  requesterId: 'ktt',
  requester: { id: 'ktt', name: 'Nguyễn Văn A', email: 'ktt@mindra.vn', status: 'ACTIVE' },
  status: EApprovalRequestStatus.Pending,
  decidedById: null,
  decidedBy: null,
  decidedAt: null,
  decisionNote: null,
  lastRemindedAt: null,
  createdAt: new Date('2026-12-20T03:00:00Z'),
  ...overrides,
});

describe('ApprovalsService', () => {
  const tx = {
    approvalRequest: {
      count: jest.fn(),
      create: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
    },
    company: { findMany: jest.fn() },
    userCompanyRole: { findMany: jest.fn() },
    companyRoleDefinition: { findUnique: jest.fn() },
    user: { findUniqueOrThrow: jest.fn() },
  };
  const client = tx as unknown as Prisma.TransactionClient;
  const prisma = {
    ...tx,
    serializable: jest.fn((work: (c: Prisma.TransactionClient) => Promise<unknown>) =>
      work(client),
    ),
  };
  const registry = new ApprovalHandlerRegistry();
  const recheck = jest.fn();
  registry.register({
    kind: EApprovalRequestKind.PeriodReopen,
    requiredAction: EPermissionAction.Reopen,
    recheck,
    apply: () => Promise.resolve([]),
    discard: () => Promise.resolve(),
    findFileIds: () => Promise.resolve([]),
    findTargetId: (_tx, request) => Promise.resolve(request.targetKey),
  });
  const permissions = {
    findGrantingRole: jest.fn(),
    findGrantingRoleName: jest.fn(),
    findCompaniesWithCell: jest.fn(),
    findRolesAt: jest.fn(),
  };
  const loginAttempts = { findLocks: jest.fn() };
  const files = { attach: jest.fn(), findRefs: jest.fn() };
  const notifications = { recordForAll: jest.fn(), dispatchAll: jest.fn() };
  const service = new ApprovalsService(
    prisma as unknown as PrismaService,
    registry,
    permissions as unknown as PermissionsService,
    { record: jest.fn() } as unknown as AuditLogService,
    notifications as unknown as NotificationsService,
    files as unknown as UploadedFilesService,
    {} as ControlSettingValuesService,
    loginAttempts as unknown as LoginAttemptsService,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    tx.company.findMany.mockResolvedValue([
      { id: 'hl', code: 'HL', name: 'Hoàn Long', status: 'ACTIVE', parentCompanyId: null },
    ]);
    tx.userCompanyRole.findMany.mockResolvedValue([{ userId: 'tgd', companyId: 'hl' }]);
    tx.companyRoleDefinition.findUnique.mockResolvedValue({ displayName: 'Tổng giám đốc' });
    tx.user.findUniqueOrThrow.mockResolvedValue({ name: 'Nguyễn Văn A' });
    recheck.mockResolvedValue(null);
    loginAttempts.findLocks.mockResolvedValue([]);
    files.attach.mockResolvedValue(true);
    files.findRefs.mockResolvedValue([]);
    notifications.recordForAll.mockResolvedValue(['n-1']);
  });

  it('H101, H102 (FIN-02 Bảng 3.3 dòng 1): the notices name a new cash source "Thêm nguồn tiền"', () => {
    expect(
      ApprovalsService.describe(EApprovalRequestKind.CashSourceCreate, 'VCB-HL', 'Hoàn Long'),
    ).toBe('Thêm nguồn tiền VCB-HL của Hoàn Long');
  });

  it('E34 (FIN-01 mục 6 dòng 23): a request keeps the role that gives its requester the cell', async () => {
    tx.approvalRequest.count.mockResolvedValue(0);
    tx.approvalRequest.create.mockResolvedValue({
      id: 'r-1',
      companyId: 'hl',
      createdAt: new Date(),
    });
    permissions.findGrantingRole.mockResolvedValue(ECompanyRole.ChiefAccountant);

    await service.submit(
      client,
      {
        kind: EApprovalRequestKind.PeriodReopen,
        companyId: 'hl',
        targetType: EApprovalTargetType.AccountingPeriod,
        targetKey: 'p-12',
        targetLabel: '12/2025',
        changes: [],
        data: { periodId: 'p-12' },
        reason: 'Nộp lại báo cáo',
        evidenceFileIds: [],
        requesterId: 'ktt',
      },
      context,
    );

    expect(permissions.findGrantingRole).toHaveBeenCalledWith('ktt', 'hl', 'FIN-02.reopen', client);
    expect(tx.approvalRequest.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          changes: { items: [], data: { periodId: 'p-12' }, requesterRole: 'CHIEF_ACCOUNTANT' },
        }) as unknown,
      }),
    );
  });

  it('FIN-21 4.9 1a, MSG-CHUNG-09: a second request names the record that waits', async () => {
    tx.approvalRequest.count.mockResolvedValue(1);

    const error: unknown = await service
      .submit(
        client,
        {
          kind: EApprovalRequestKind.PeriodReopen,
          companyId: 'hl',
          targetType: EApprovalTargetType.AccountingPeriod,
          targetKey: 'p-12',
          targetLabel: '12/2025',
          changes: [],
          data: {},
          reason: 'Nộp lại báo cáo',
          evidenceFileIds: [],
          requesterId: 'ktt',
        },
        context,
      )
      .catch((e: unknown) => e);

    expect(error).toMatchObject({
      code: EApiErrorCode.ApprovalAlreadyPending,
      mentions: [EApprovalTargetType.AccountingPeriod, '12/2025'],
    });
  });

  it('R21, E34: 4b names the role kept with the request, not the first role held', async () => {
    tx.approvalRequest.findUnique.mockResolvedValue(requestRow());
    permissions.findCompaniesWithCell.mockResolvedValue(new Map([['ktt', new Set()]]));
    permissions.findRolesAt.mockResolvedValue([
      ECompanyRole.Accountant,
      ECompanyRole.ChiefAccountant,
    ]);

    const error: unknown = await service.approve(tgd, 'r-1', context).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(AppException);
    expect((error as AppException).code).toBe(EApiErrorCode.ApprovalRequesterLacksPermission);
    expect((error as AppException).mentions).toEqual([
      'Nguyễn Văn A',
      ECompanyRole.ChiefAccountant,
      'Hoàn Long',
    ]);
  });

  it('an older request without the role names the first role held there', async () => {
    tx.approvalRequest.findUnique.mockResolvedValue(
      requestRow({ changes: { items: [], data: {} } }),
    );
    permissions.findCompaniesWithCell.mockResolvedValue(new Map([['ktt', new Set()]]));
    permissions.findRolesAt.mockResolvedValue([ECompanyRole.Accountant]);

    const error: unknown = await service.approve(tgd, 'r-1', context).catch((e: unknown) => e);

    expect((error as AppException).mentions).toEqual([
      'Nguyễn Văn A',
      ECompanyRole.Accountant,
      'Hoàn Long',
    ]);
  });

  describe('6a, issue #82: one sentence, the first thing that fails', () => {
    const LOCK = { ip: '203.0.113.9', lockedUntil: new Date(), lockedAt: new Date() };
    const unusable = () =>
      new AppException(409, EApiErrorCode.ApprovalAccountUnusable, 'The account is out of use');
    const refusalOf = async (status: string, locks: object[], isHeld: boolean) => {
      tx.approvalRequest.findUnique.mockResolvedValue(
        requestRow({
          requester: { id: 'ktt', name: 'Nguyễn Văn A', email: 'ktt@mindra.vn', status },
        }),
      );
      loginAttempts.findLocks.mockResolvedValue(locks);
      permissions.findCompaniesWithCell.mockResolvedValue(
        new Map([['ktt', new Set(isHeld ? ['hl'] : [])]]),
      );
      permissions.findRolesAt.mockResolvedValue([]);
      const error: unknown = await service.approve(tgd, 'r-1', context).catch((e: unknown) => e);
      return (error as AppException).code;
    };

    beforeEach(() => recheck.mockResolvedValue(unusable()));

    it.each([
      [
        'R110 locked for a while',
        'ACTIVE',
        [LOCK],
        EApiErrorCode.ApprovalRequesterTemporarilyLocked,
      ],
      ['R111 locked for long', 'LOCKED', [], EApiErrorCode.ApprovalRequesterInactive],
      ['R111 locked both ways', 'LOCKED', [LOCK], EApiErrorCode.ApprovalRequesterInactive],
      ['R112 active without the cell', 'ACTIVE', [], EApiErrorCode.ApprovalAccountUnusable],
    ])('%s', async (_name, status, locks, code) => {
      await expect(refusalOf(status, locks, false)).resolves.toBe(code);
    });

    it('the lost permission is said last, when the record itself is right', async () => {
      recheck.mockResolvedValue(null);

      await expect(refusalOf('ACTIVE', [], false)).resolves.toBe(
        EApiErrorCode.ApprovalRequesterLacksPermission,
      );
    });
  });

  it('R22: an expired request is listed to whoever would have decided it, and to nobody else', async () => {
    tx.approvalRequest.findMany.mockResolvedValue([
      requestRow({ status: EApprovalRequestStatus.Expired }),
    ]);

    const forDecider = await service.findAll(tgd);
    const forOther = await service.findAll({ id: 'kt', activeCompanyId: 'hl' } as IAuthUser);

    expect(tx.approvalRequest.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          OR: [
            { requesterId: 'tgd' },
            { decidedById: 'tgd' },
            { status: EApprovalRequestStatus.Pending },
            { status: EApprovalRequestStatus.Expired },
          ],
        },
      }),
    );
    expect(forDecider.map(({ id, status }) => [id, status])).toEqual([
      ['r-1', EApprovalRequestStatus.Expired],
    ]);
    expect(forOther).toEqual([]);
  });
});
