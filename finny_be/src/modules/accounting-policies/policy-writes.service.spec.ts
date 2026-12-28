import { EAccountingPolicyKey, EApiErrorCode, POLICY_DEFINITIONS } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { PermissionsService } from '../access-control/permissions.service';
import { StaleRecordService } from '../access-control/stale-record.service';
import { RegulationReadsService } from '../accounting-regulations/regulation-reads.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { LedgerCatalogService } from '../journal/ledger-catalog.service';
import { ControlRecipientsService } from '../notifications/control-recipients.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PolicyReadsService } from './policy-reads.service';
import { PolicyWritesService } from './policy-writes.service';
import { composeSuggestedChoices } from './policy.rules';

const { ToolAllocationMaxMonths, CashFlowMethod } = EAccountingPolicyKey;
const user = { id: 'ktt', activeCompanyId: 'hl' } as IAuthUser;
const context = {} as IAuditContext;
const READ_AT = '2027-01-12T03:05:00.000Z';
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
    $executeRaw: jest.fn(),
    accountingPolicyChoice: {
      count: jest.fn(),
      createMany: jest.fn(),
      updateMany: jest.fn(),
      findUniqueOrThrow: jest.fn(),
    },
  };
  const prisma = {
    serializable: jest.fn((run: (client: typeof tx) => Promise<unknown>) => run(tx)),
    $transaction: jest.fn((read: (client: typeof tx) => Promise<unknown>) => read(tx)),
  };
  const reads = {
    findYearRow: jest.fn(),
    findStoredChoice: jest.fn(),
    findSuggested: jest.fn(),
    findYear: jest.fn(),
    hasPostedEntry: jest.fn(),
  };
  const ledgerCatalog = { readYearPeriods: jest.fn(), lockPeriodsForChange: jest.fn() };
  const regulations = { isOfCompany: jest.fn() };
  const auditLog = { record: jest.fn() };
  const staleRecords = { describeChange: jest.fn() };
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
    ledgerCatalog as unknown as LedgerCatalogService,
    staleRecords as unknown as StaleRecordService,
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
    reads.hasPostedEntry.mockResolvedValue(false);
    ledgerCatalog.readYearPeriods.mockResolvedValue([{ id: 'p-01' }, { id: 'p-02' }]);
    regulations.isOfCompany.mockResolvedValue(true);
    tx.accountingPolicyChoice.count.mockResolvedValue(0);
    tx.accountingPolicyChoice.updateMany.mockResolvedValue({ count: 1 });
    recipients.findForCatalogueChange.mockResolvedValue(['tgd-hl']);
    notifications.recordForAll.mockResolvedValue(['n-1']);
    permissions.composeActorLabel.mockResolvedValue('A (Kế toán trưởng)');
  });

  describe('apply', () => {
    it('H11: saves the 11 suggested choices of the year and logs it, telling nobody', async () => {
      await service.apply(user, 'fy-2027', {}, context);

      const [[{ data }]] = tx.accountingPolicyChoice.createMany.mock.calls as [
        [{ data: { policyKey: string }[] }],
      ];
      expect(data.map((row) => row.policyKey)).toEqual(POLICY_DEFINITIONS.map((item) => item.key));
      expect(auditLog.record).toHaveBeenCalledTimes(1);
      expect(notifications.recordForAll).not.toHaveBeenCalled();
    });

    it('R34: a year applied already is not applied again', async () => {
      tx.accountingPolicyChoice.count.mockResolvedValue(11);

      const failure = await failureOf(service.apply(user, 'fy-2027', {}, context));

      expect(failure?.code).toBe(EApiErrorCode.PolicyYearAlreadyApplied);
      expect(tx.accountingPolicyChoice.createMany).not.toHaveBeenCalled();
    });

    it('E16: a parallel apply that loses the unique index reads as applied already', async () => {
      prisma.serializable.mockRejectedValueOnce(
        new Prisma.PrismaClientKnownRequestError('unique', { code: 'P2002', clientVersion: 'x' }),
      );

      const failure = await failureOf(service.apply(user, 'fy-2027', {}, context));

      expect(failure?.code).toBe(EApiErrorCode.PolicyYearAlreadyApplied);
    });

    it('R25 (5a): a suggestion off the law without a regulation does not apply', async () => {
      reads.findSuggested.mockResolvedValue(
        composeSuggestedChoices([{ ...stored, value: '24', reason: 'x' }]),
      );

      const failure = await failureOf(service.apply(user, 'fy-2027', {}, context));

      expect(failure?.code).toBe(EApiErrorCode.PolicyRegulationRequired);
    });
  });

  describe('apply with the values on the screen (bước 3)', () => {
    const { FixedAssetThreshold } = EAccountingPolicyKey;
    const threshold = {
      key: FixedAssetThreshold,
      value: '20000000',
      legalBasis: 'Quy chế 01/2027/QC-HL',
      regulationId: 'qc-1',
      reason: 'Tài sản nhỏ',
    };
    const auditEntries = () =>
      (auditLog.record.mock.calls as [unknown, unknown, { before: unknown; after: unknown }[]][])
        .flatMap(([, , entries]) => entries)
        .map(({ before, after }) => ({ before, after }));

    it('H30, H32: keeps what was typed, logs it beside the application and tells the CEO', async () => {
      await service.apply(user, 'fy-2027', { choices: [threshold] }, context);

      const [[{ data }]] = tx.accountingPolicyChoice.createMany.mock.calls as [
        [{ data: { policyKey: string; value: string; regulationId: string | null }[] }],
      ];
      expect(data).toHaveLength(11);
      expect(data.find(({ policyKey }) => policyKey === FixedAssetThreshold)).toMatchObject({
        value: '20000000',
        regulationId: 'qc-1',
      });
      const [applied, changed, ...others] = auditEntries();
      expect(applied?.before).toBeNull();
      expect(changed).toMatchObject({
        before: { key: FixedAssetThreshold, value: '30000000' },
        after: { key: FixedAssetThreshold, value: '20000000' },
      });
      expect(others).toEqual([]);
      expect(notifications.recordForAll).toHaveBeenCalledTimes(1);
      expect(notifications.dispatchAll).toHaveBeenCalledWith(['n-1']);
    });

    it('E81: a value off the law carried from the year before is not told again', async () => {
      reads.findSuggested.mockResolvedValue(composeSuggestedChoices([threshold]));

      await service.apply(user, 'fy-2027', { choices: [threshold] }, context);

      expect(auditEntries()).toHaveLength(1);
      expect(notifications.recordForAll).not.toHaveBeenCalled();
    });

    it('E80: back to the value by law, logged and told to nobody', async () => {
      reads.findSuggested.mockResolvedValue(composeSuggestedChoices([threshold]));

      await service.apply(
        user,
        'fy-2027',
        { choices: [{ ...threshold, value: '30000000', regulationId: null, reason: null }] },
        context,
      );

      expect(auditEntries()[1]).toMatchObject({
        before: { value: '20000000' },
        after: { value: '30000000', regulationId: null },
      });
      expect(notifications.recordForAll).not.toHaveBeenCalled();
    });

    it('R40, R43: names every choice and field refused at once, saves nothing', async () => {
      regulations.isOfCompany.mockImplementation((_tx: unknown, id: string) =>
        Promise.resolve(id !== 'qc-md'),
      );

      const failure = await failureOf(
        service.apply(
          user,
          'fy-2027',
          {
            choices: [
              { ...threshold, regulationId: 'qc-md' },
              { ...stored, value: '37' },
            ],
          },
          context,
        ),
      );

      expect(failure?.fieldErrors?.map(({ field, code }) => [field, code])).toEqual([
        [`choices.${ToolAllocationMaxMonths}.value`, EApiErrorCode.PolicyMonthsOutOfRange],
        [`choices.${FixedAssetThreshold}.regulationId`, EApiErrorCode.PolicyRegulationRequired],
      ]);
      expect(tx.accountingPolicyChoice.createMany).not.toHaveBeenCalled();
      expect(notifications.recordForAll).not.toHaveBeenCalled();
    });

    it('R43: dòng 10 sent with another value is refused, sent as it is does nothing', async () => {
      const cashFlow = composeSuggestedChoices(null).find(({ key }) => key === CashFlowMethod);
      if (!cashFlow) throw new Error('No such choice');

      const failure = await failureOf(
        service.apply(user, 'fy-2027', { choices: [{ ...cashFlow, value: 'Gián tiếp' }] }, context),
      );
      await service.apply(user, 'fy-2027', { choices: [cashFlow] }, context);

      expect(failure?.code).toBe(EApiErrorCode.PolicyFixed);
      expect(auditEntries()).toHaveLength(1);
    });
  });

  describe('update', () => {
    const offLaw = {
      value: '24',
      legalBasis: 'QC riêng',
      regulationId: 'qc-1',
      reason: 'Công cụ dùng không quá 2 năm',
      expectedUpdatedAt: READ_AT,
    };

    it('H14: a value off the law is saved, logged and told once to the CEO (dòng 24)', async () => {
      await service.update(user, 'fy-2027', ToolAllocationMaxMonths, offLaw, context);

      expect(tx.accountingPolicyChoice.updateMany).toHaveBeenCalledWith({
        where: {
          fiscalYearId: 'fy-2027',
          policyKey: ToolAllocationMaxMonths,
          updatedAt: new Date(READ_AT),
        },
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
      await service.update(
        user,
        'fy-2027',
        ToolAllocationMaxMonths,
        { ...stored, expectedUpdatedAt: READ_AT },
        context,
      );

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
        service.update(
          user,
          'fy-2027',
          CashFlowMethod,
          { ...stored, value: 'Gián tiếp', expectedUpdatedAt: READ_AT },
          context,
        ),
      );

      expect(failure?.code).toBe(EApiErrorCode.PolicyFixed);
    });

    it('R41 (5b): a year with a posted entry is refused, naming it and the next one', async () => {
      reads.hasPostedEntry.mockResolvedValue(true);

      const failure = await failureOf(
        service.update(user, 'fy-2027', ToolAllocationMaxMonths, offLaw, context),
      );

      expect(failure).toMatchObject({
        code: EApiErrorCode.PolicyYearLocked,
        mentions: ['2027', '2028'],
      });
      expect(ledgerCatalog.lockPeriodsForChange).toHaveBeenCalledWith(tx, 'hl', ['p-01', 'p-02']);
      expect(tx.accountingPolicyChoice.updateMany).not.toHaveBeenCalled();
    });

    it.each([
      ['H78', false, EApiErrorCode.PolicyChoiceChanged, ['B', 'CHIEF_ACCOUNTANT', READ_AT]],
      ['H79', true, EApiErrorCode.PolicyChoiceChangedByYou, [READ_AT]],
    ])(
      'US-04 %s (2.3 dòng 6): a choice saved since it was read is kept',
      async (_case, isOwn, code, mentions) => {
        tx.accountingPolicyChoice.updateMany.mockResolvedValue({ count: 0 });
        tx.accountingPolicyChoice.findUniqueOrThrow.mockResolvedValue({ updatedAt: new Date() });
        staleRecords.describeChange.mockResolvedValue({ isOwn, mentions });

        const failure = await failureOf(
          service.update(user, 'fy-2027', ToolAllocationMaxMonths, offLaw, context),
        );

        expect(failure).toMatchObject({
          code,
          mentions: [ToolAllocationMaxMonths, '2027', ...mentions],
        });
        expect(auditLog.record).not.toHaveBeenCalled();
        expect(notifications.recordForAll).not.toHaveBeenCalled();
      },
    );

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
