import { EAccountingPolicyKey, EApiErrorCode, POLICY_DEFINITIONS } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { PermissionsService } from '../access-control/permissions.service';
import { RegulationReadsService } from '../accounting-regulations/regulation-reads.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { ControlRecipientsService } from '../notifications/control-recipients.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PolicyReadsService } from './policy-reads.service';
import { PolicyWritesService } from './policy-writes.service';
import { composeSuggestedChoices } from './policy.rules';

const { ToolAllocationMaxMonths, CashFlowMethod } = EAccountingPolicyKey;
const user = { id: 'ktt', activeCompanyId: 'hl' } as IAuthUser;
const context = {} as IAuditContext;
const year = { id: 'fy-2027', companyId: 'hl', year: 2027, company: { name: 'Hoàn Long' } };
const stored = {
  key: ToolAllocationMaxMonths,
  value: '36',
  legalBasis: 'Nghị định 320/2025/NĐ-CP Điều 10 khoản 6 điểm a',
  regulationId: null,
  reason: null,
};

describe('PolicyWritesService', () => {
  const tx = {
    accountingPolicyChoice: { count: jest.fn(), createMany: jest.fn(), updateMany: jest.fn() },
  };
  const prisma = {
    serializable: jest.fn((run: (client: typeof tx) => Promise<unknown>) => run(tx)),
  };
  const reads = {
    findYearRow: jest.fn(),
    findStoredChoice: jest.fn(),
    findSuggested: jest.fn(),
    findYear: jest.fn(),
  };
  const regulations = { isOfCompany: jest.fn() };
  const auditLog = { record: jest.fn() };
  const recipients = { findForCatalogueChange: jest.fn() };
  const notifications = { recordForAll: jest.fn(), dispatchAll: jest.fn() };
  const permissions = { composeActorLabel: jest.fn() };
  const service = new PolicyWritesService(
    prisma as unknown as PrismaService,
    reads as unknown as PolicyReadsService,
    regulations as unknown as RegulationReadsService,
    auditLog as unknown as AuditLogService,
    recipients as unknown as ControlRecipientsService,
    notifications as unknown as NotificationsService,
    permissions as unknown as PermissionsService,
  );
  const failureOf = async (promise: Promise<unknown>): Promise<AppException | undefined> => {
    try {
      await promise;
      return undefined;
    } catch (error) {
      if (error instanceof AppException) {
        return error;
      }
      throw error;
    }
  };

  beforeEach(() => {
    jest.clearAllMocks();
    reads.findYearRow.mockResolvedValue(year);
    reads.findStoredChoice.mockResolvedValue(stored);
    reads.findSuggested.mockResolvedValue(composeSuggestedChoices(null));
    reads.findYear.mockResolvedValue({ fiscalYearId: 'fy-2027' });
    regulations.isOfCompany.mockResolvedValue(true);
    tx.accountingPolicyChoice.count.mockResolvedValue(0);
    tx.accountingPolicyChoice.updateMany.mockResolvedValue({ count: 1 });
    recipients.findForCatalogueChange.mockResolvedValue(['tgd-hl']);
    notifications.recordForAll.mockResolvedValue(['n-1']);
    permissions.composeActorLabel.mockResolvedValue('A (Kế toán trưởng)');
  });

  describe('apply', () => {
    it('H11: saves the 11 suggested choices of the year and logs it, telling nobody', async () => {
      await service.apply(user, 'fy-2027', context);

      const [[{ data }]] = tx.accountingPolicyChoice.createMany.mock.calls as [
        [{ data: { policyKey: string }[] }],
      ];
      expect(data.map((row) => row.policyKey)).toEqual(POLICY_DEFINITIONS.map((item) => item.key));
      expect(auditLog.record).toHaveBeenCalledTimes(1);
      expect(notifications.recordForAll).not.toHaveBeenCalled();
    });

    it('R34: a year applied already is not applied again', async () => {
      tx.accountingPolicyChoice.count.mockResolvedValue(11);

      const failure = await failureOf(service.apply(user, 'fy-2027', context));

      expect(failure?.code).toBe(EApiErrorCode.PolicyYearAlreadyApplied);
      expect(tx.accountingPolicyChoice.createMany).not.toHaveBeenCalled();
    });

    it('E16: a parallel apply that loses the unique index reads as applied already', async () => {
      prisma.serializable.mockRejectedValueOnce(
        new Prisma.PrismaClientKnownRequestError('unique', { code: 'P2002', clientVersion: 'x' }),
      );

      const failure = await failureOf(service.apply(user, 'fy-2027', context));

      expect(failure?.code).toBe(EApiErrorCode.PolicyYearAlreadyApplied);
    });

    it('R25 (5a): a suggestion off the law without a regulation does not apply', async () => {
      reads.findSuggested.mockResolvedValue(
        composeSuggestedChoices([{ ...stored, value: '24', reason: 'x' }]),
      );

      const failure = await failureOf(service.apply(user, 'fy-2027', context));

      expect(failure?.code).toBe(EApiErrorCode.PolicyRegulationRequired);
    });
  });

  describe('update', () => {
    const offLaw = {
      value: '24',
      legalBasis: 'QC riêng',
      regulationId: 'qc-1',
      reason: 'Công cụ dùng không quá 2 năm',
    };

    it('H14: a value off the law is saved, logged and told once to the CEO (dòng 24)', async () => {
      await service.update(user, 'fy-2027', ToolAllocationMaxMonths, offLaw, context);

      expect(tx.accountingPolicyChoice.updateMany).toHaveBeenCalledWith({
        where: { fiscalYearId: 'fy-2027', policyKey: ToolAllocationMaxMonths },
        data: { value: '24', legalBasis: 'QC riêng', regulationId: 'qc-1', reason: offLaw.reason },
      });
      expect(recipients.findForCatalogueChange).toHaveBeenCalledWith(tx, 'hl', 'ktt');
      expect(notifications.recordForAll).toHaveBeenCalledWith(
        tx,
        ['tgd-hl'],
        expect.objectContaining({
          payload: expect.objectContaining({
            policyKey: ToolAllocationMaxMonths,
            year: 2027,
            companyName: 'Hoàn Long',
          }) as unknown,
        }),
      );
      expect(notifications.dispatchAll).toHaveBeenCalledWith(['n-1']);
    });

    it('H13: a value by law tells nobody', async () => {
      await service.update(user, 'fy-2027', ToolAllocationMaxMonths, { ...stored }, context);

      expect(tx.accountingPolicyChoice.updateMany).toHaveBeenCalled();
      expect(notifications.recordForAll).not.toHaveBeenCalled();
    });

    it('R22, R23 (5a, 5e): refused before anything is written', async () => {
      const failure = await failureOf(
        service.update(
          user,
          'fy-2027',
          ToolAllocationMaxMonths,
          { ...offLaw, regulationId: null, reason: null },
          context,
        ),
      );

      expect(failure?.code).toBe(EApiErrorCode.FieldsRejected);
      expect(prisma.serializable).not.toHaveBeenCalled();
    });

    it('R29 (QT-93 h): dòng 10 is never changed', async () => {
      const failure = await failureOf(
        service.update(user, 'fy-2027', CashFlowMethod, { ...stored, value: 'Gián tiếp' }, context),
      );

      expect(failure?.code).toBe(EApiErrorCode.PolicyFixed);
    });

    it('R31: a year nobody applied takes no single change', async () => {
      reads.findStoredChoice.mockResolvedValue(null);

      const failure = await failureOf(
        service.update(user, 'fy-2027', ToolAllocationMaxMonths, offLaw, context),
      );

      expect(failure?.code).toBe(EApiErrorCode.PolicyYearNotApplied);
    });

    it('R30: a regulation of another company is refused', async () => {
      regulations.isOfCompany.mockResolvedValue(false);

      const failure = await failureOf(
        service.update(user, 'fy-2027', ToolAllocationMaxMonths, offLaw, context),
      );

      expect(failure?.fieldErrors?.[0]?.code).toBe(EApiErrorCode.PolicyRegulationRequired);
      expect(tx.accountingPolicyChoice.updateMany).not.toHaveBeenCalled();
    });
  });
});
