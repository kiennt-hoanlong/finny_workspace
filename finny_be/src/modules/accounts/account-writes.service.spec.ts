import {
  ACCOUNT_TRACKING_FIELDS,
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EAuditRejectionReason,
  EManualControlLevel,
  EPermissionAction,
} from '@finny/shared';
import { HttpStatus } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { PermissionsService } from '../access-control/permissions.service';
import { StaleRecordService } from '../access-control/stale-record.service';
import { RegulationReadsService } from '../accounting-regulations/regulation-reads.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { PasswordConfirmationService } from '../auth/password-confirmation.service';
import { WorkingCompanyService } from '../auth/working-company.service';
import { CatalogueUsageService } from '../journal/catalogue-usage.service';
import { UsersService } from '../users/users.service';
import { AccountCashUseService } from './account-cash-use.service';
import { AccountControlNoticesService } from './account-control-notices.service';
import { AccountReadsService } from './account-reads.service';
import { AccountVersionsService } from './account-versions.service';
import { AccountWritesService } from './account-writes.service';

const { Free, Sensitive, Blocked } = EManualControlLevel;
const user = { id: 'ktt', activeCompanyId: 'md' } as IAuthUser;
const audit = {} as IAuditContext;
const request = { audit, path: '/accounts/64171' };
const PASSWORD = 'right-Passw0rd';
const READ_AT = new Date('2027-01-12T03:05:00.000Z');
const SAVED_AT = new Date('2027-01-12T04:00:00.000Z');

const wrongPassword = new AppException(
  HttpStatus.FORBIDDEN,
  EApiErrorCode.PasswordConfirmationWrong,
  'Wrong password',
);

/** Mục 2.3 dòng 13: a new manual control level is saved only after the caller's own password. */
describe('AccountWritesService.update: the password of a new control level', () => {
  const row = (id: string, level: EManualControlLevel, parentId: string | null = null) => ({
    id,
    code: id,
    companyId: null,
    name: `Tài khoản ${id}`,
    nameEn: null,
    parentId,
    postingLocked: false,
    unlockRegulationId: null,
    isForeignMonetaryItem: false,
    manualControlLevel: level,
    updatedAt: READ_AT,
  });
  /** Levels as the database holds them outside the transaction, then inside it. */
  let outside: Record<string, EManualControlLevel>;
  let inside: Record<string, EManualControlLevel>;
  const finder = (levels: () => Record<string, EManualControlLevel>) =>
    jest.fn(({ where }: { where: { id: string } }) => {
      const level = levels()[where.id];
      return Promise.resolve(
        level ? row(where.id, level, where.id === '64171' ? '6417' : null) : null,
      );
    });
  const tx = {
    account: {
      findFirst: finder(() => inside),
      findMany: jest.fn().mockResolvedValue([]),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
  };
  const prisma = {
    account: { findFirst: finder(() => outside) },
    company: { findFirstOrThrow: jest.fn().mockResolvedValue({ id: 'hl', name: 'Hoàn Long' }) },
    serializable: jest.fn((work: (client: Prisma.TransactionClient) => Promise<unknown>) =>
      work(tx as unknown as Prisma.TransactionClient),
    ),
  };
  const permissions = {
    findHeld: jest.fn(),
    findGrantingRoleName: jest.fn(),
  };
  const auditLog = { record: jest.fn(), recordRejection: jest.fn() };
  const holdPolicy = (atWorkingCompany: boolean, atRoot: boolean): void => {
    const cells = [EPermissionAction.View, EPermissionAction.ChangePolicy].map((action) =>
      composePermissionCode(EAuditModule.Fin02, action),
    );
    permissions.findHeld.mockImplementation((_userId: string, companyId: string) =>
      Promise.resolve((companyId === 'hl' ? atRoot : atWorkingCompany) ? cells : []),
    );
  };
  const passwordConfirmation = { confirm: jest.fn() };
  const staleRecords = { describeChange: jest.fn() };
  const notices = { recordLevelChanged: jest.fn(), dispatch: jest.fn() };
  const service = new AccountWritesService(
    prisma as unknown as PrismaService,
    { findOne: jest.fn().mockResolvedValue({ id: '64171' }) } as unknown as AccountReadsService,
    permissions as unknown as PermissionsService,
    {
      findById: jest.fn().mockResolvedValue({ name: 'Mindra' }),
    } as unknown as WorkingCompanyService,
    auditLog as unknown as AuditLogService,
    notices as unknown as AccountControlNoticesService,
    { findOne: jest.fn().mockResolvedValue({ name: 'KTT' }) } as unknown as UsersService,
    {} as RegulationReadsService,
    passwordConfirmation as unknown as PasswordConfirmationService,
    {} as AccountCashUseService,
    {} as CatalogueUsageService,
    new AccountVersionsService(staleRecords as unknown as StaleRecordService),
  );
  const save = (dto: object, password?: string) =>
    service.update(
      '64171',
      { expectedUpdatedAt: READ_AT.toISOString(), ...dto },
      user,
      request,
      password,
    );
  const codeOf = async (promise: Promise<unknown>): Promise<EApiErrorCode | undefined> => {
    const error: unknown = await promise.catch((caught: unknown) => caught);
    return error instanceof AppException ? error.code : undefined;
  };

  beforeEach(() => {
    jest.clearAllMocks();
    outside = { '6417': Free, '64171': Free };
    inside = outside;
    holdPolicy(true, true);
    permissions.findGrantingRoleName.mockResolvedValue('Kế toán trưởng');
    passwordConfirmation.confirm.mockResolvedValue(undefined);
    notices.recordLevelChanged.mockResolvedValue([]);
    staleRecords.describeChange.mockResolvedValue({
      isOwn: false,
      mentions: ['Trần Thị B', 'CHIEF_ACCOUNTANT', SAVED_AT.toISOString()],
    });
  });

  it('H28: the password is checked before the transaction that writes the new level', async () => {
    await save({ manualControlLevel: Sensitive }, PASSWORD);

    expect(passwordConfirmation.confirm).toHaveBeenCalledWith(user, PASSWORD, audit);
    expect(passwordConfirmation.confirm.mock.invocationCallOrder[0]).toBeLessThan(
      prisma.serializable.mock.invocationCallOrder[0] ?? 0,
    );
    expect(tx.account.update).toHaveBeenCalledWith({
      where: { id: '64171' },
      data: expect.objectContaining({ manualControlLevel: Sensitive }) as unknown,
    });
  });

  it('E19: a looser level is a change too', async () => {
    outside = { '6417': Free, '64171': Blocked };
    inside = outside;

    await save({ manualControlLevel: Free }, PASSWORD);

    expect(passwordConfirmation.confirm).toHaveBeenCalledTimes(1);
  });

  it('E18: the level it has already, or none, asks nothing', async () => {
    await save({ name: 'Đổi tên', manualControlLevel: Free });
    await save({ name: 'Đổi tên' });

    expect(passwordConfirmation.confirm).not.toHaveBeenCalled();
    expect(tx.account.update).toHaveBeenCalledTimes(2);
  });

  it('R29: a wrong password opens no transaction', async () => {
    passwordConfirmation.confirm.mockRejectedValue(wrongPassword);

    expect(await codeOf(save({ manualControlLevel: Sensitive }, 'wrong'))).toBe(
      EApiErrorCode.PasswordConfirmationWrong,
    );
    expect(prisma.serializable).not.toHaveBeenCalled();
  });

  it('R30, 3c: without "Đổi chính sách" the password is not even looked at', async () => {
    holdPolicy(false, false);

    expect(await codeOf(save({ manualControlLevel: Sensitive }, 'wrong'))).toBe(
      EApiErrorCode.AccountPolicyChangeDenied,
    );
    expect(passwordConfirmation.confirm).not.toHaveBeenCalled();
  });

  it('R31, 3b: looser than the parent is refused before the password', async () => {
    outside = { '6417': Sensitive, '64171': Sensitive };
    inside = outside;

    expect(await codeOf(save({ manualControlLevel: Free }, 'wrong'))).toBe(
      EApiErrorCode.AccountControlLooserThanParent,
    );
    expect(passwordConfirmation.confirm).not.toHaveBeenCalled();
  });

  it('R31, 3b before 3c: looser than the parent and without "Đổi chính sách"', async () => {
    holdPolicy(false, false);
    outside = { '6417': Sensitive, '64171': Sensitive };
    inside = outside;

    expect(await codeOf(save({ manualControlLevel: Free }, 'wrong'))).toBe(
      EApiErrorCode.AccountControlLooserThanParent,
    );
    expect(passwordConfirmation.confirm).not.toHaveBeenCalled();
  });

  it('E21: a level someone else changed meanwhile is not put back without the password', async () => {
    outside = { '6417': Free, '64171': Sensitive };
    inside = { '6417': Free, '64171': Blocked };

    expect(await codeOf(save({ name: 'Đổi tên', manualControlLevel: Sensitive }))).toBe(
      EApiErrorCode.PasswordConfirmationRequired,
    );
    expect(tx.account.update).not.toHaveBeenCalled();
    expect(notices.recordLevelChanged).not.toHaveBeenCalled();
  });

  it('issue #81: lifting the posting lock with a new level asks once', async () => {
    const regulationId = 'e4b1c1d6-0000-4000-8000-000000000001';

    await save(
      { postingLocked: false, unlockRegulationId: regulationId, manualControlLevel: Sensitive },
      PASSWORD,
    );

    expect(passwordConfirmation.confirm).toHaveBeenCalledTimes(1);
  });

  it('US-15 R08: held at the working company only, a shared level is refused before the password', async () => {
    holdPolicy(true, false);

    expect(await codeOf(save({ manualControlLevel: Sensitive }, 'wrong'))).toBe(
      EApiErrorCode.AccountPolicyChangeDenied,
    );
    expect(passwordConfirmation.confirm).not.toHaveBeenCalled();
    expect(prisma.serializable).not.toHaveBeenCalled();
  });

  it('US-15 H10: held at Hoàn Long only, a shared level is changed, told with the role held there', async () => {
    holdPolicy(false, true);
    permissions.findGrantingRoleName.mockImplementation((_userId: string, companyId: string) =>
      Promise.resolve(companyId === 'hl' ? 'Kế toán trưởng' : null),
    );

    await save({ manualControlLevel: Sensitive }, PASSWORD);

    expect(notices.recordLevelChanged).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({ actorRole: 'Kế toán trưởng' }),
    );
  });

  it('US-15 R16: a refusal inside a transaction that ran twice is logged once, after it', async () => {
    holdPolicy(false, false);
    // Read outside, the level is the one sent; someone else changed it before the transaction.
    outside = { '6417': Free, '64171': Sensitive };
    inside = { '6417': Free, '64171': Blocked };
    let isOpen = false;
    prisma.serializable.mockImplementationOnce(async (work) => {
      isOpen = true;
      const client = tx as unknown as Prisma.TransactionClient;
      await work(client).catch(() => undefined);
      return work(client).finally(() => {
        isOpen = false;
      });
    });
    auditLog.recordRejection.mockImplementationOnce(() => {
      expect(isOpen).toBe(false);
      return Promise.resolve();
    });

    expect(await codeOf(save({ name: 'Đổi tên', manualControlLevel: Sensitive }))).toBe(
      EApiErrorCode.AccountPolicyChangeDenied,
    );
    expect(auditLog.recordRejection.mock.calls).toEqual([
      [
        audit,
        {
          path: request.path,
          attempted: composePermissionCode(EAuditModule.Fin02, EPermissionAction.ChangePolicy),
          reason: EAuditRejectionReason.MissingPermission,
          module: EAuditModule.Fin02,
        },
      ],
    ]);
  });

  it('US-15 R15: no other refusal is logged as one', async () => {
    passwordConfirmation.confirm.mockRejectedValue(wrongPassword);
    await codeOf(save({ manualControlLevel: Sensitive }, 'wrong'));
    outside = { '6417': Sensitive, '64171': Sensitive };
    holdPolicy(false, false);
    await codeOf(save({ manualControlLevel: Free }));

    expect(auditLog.recordRejection).not.toHaveBeenCalled();
  });

  describe('US-23: saved since the form was opened (mục 2.3 dòng 6)', () => {
    const savedAt = (level: EManualControlLevel, updatedAt: Date) => ({
      ...row('64171', level),
      updatedAt,
    });

    it('E01, E02 an old version is refused before the password, whatever the save asks for', async () => {
      const expectedUpdatedAt = '2027-01-01T00:00:00.000Z';

      const codes = [
        await codeOf(save({ manualControlLevel: Sensitive, expectedUpdatedAt }, 'wrong')),
        await codeOf(
          save({ postingLocked: false, unlockRegulationId: 'qc-1', expectedUpdatedAt }, 'wrong'),
        ),
        await codeOf(save({ name: 'Đổi tên', expectedUpdatedAt })),
      ];

      expect(codes).toEqual(codes.map(() => EApiErrorCode.AccountChanged));
      expect(passwordConfirmation.confirm).not.toHaveBeenCalled();
      expect(prisma.serializable).not.toHaveBeenCalled();
    });

    it('E14 saved between the check and the transaction: refused there, the password asked once', async () => {
      tx.account.findFirst.mockResolvedValueOnce(savedAt(Free, SAVED_AT));

      expect(await codeOf(save({ manualControlLevel: Sensitive }, PASSWORD))).toBe(
        EApiErrorCode.AccountChanged,
      );
      expect(passwordConfirmation.confirm).toHaveBeenCalledTimes(1);
      expect(tx.account.update).not.toHaveBeenCalled();
      expect(tx.account.updateMany).not.toHaveBeenCalled();
      expect(auditLog.record).not.toHaveBeenCalled();
      expect(notices.recordLevelChanged).not.toHaveBeenCalled();
    });

    it('H10 a save that changes nothing writes nothing: the version stays with its line', async () => {
      const tracking = Object.fromEntries(ACCOUNT_TRACKING_FIELDS.map((field) => [field, false]));
      tx.account.findFirst.mockResolvedValueOnce({ ...row('64171', Free), ...tracking });

      await save({ name: 'Tài khoản 64171', manualControlLevel: Free });

      expect(tx.account.update).not.toHaveBeenCalled();
      expect(auditLog.record).not.toHaveBeenCalled();
    });
  });
});
