import {
  EApiErrorCode,
  EAuditAction,
  ENumberingChoiceStatus,
  ENumberResetCycle,
  INumberingRuleInput,
} from '@finny/shared';
import { HttpStatus, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { toDateColumn } from '../../database/date-column';
import { IAuditEntry } from '../audit-log/audit-log.service';
import { ILedgerWriteOutcome, LedgerWriteService } from '../journal/ledger-write.service';
import { INumberingRowState, NumberingReadsService } from './numbering-reads.service';
import { NumberingRuleWritesService } from './numbering-rule-writes.service';
import { IStoredNumberingRule } from './numbering-rule.rules';
import { TNumberingRuleRow } from './numbering-rule.view';

const COMPANY = 'company-hl';
const TYPE = { id: 'type-pc', code: 'PC', name: 'Phiếu chi' };
const user = { id: 'user-1', activeCompanyId: COMPANY } as IAuthUser;
const context = {} as IAuditContext;

const YEAR_2027 = { id: 'fy27', year: 2027, startDate: '2027-01-01', endDate: '2027-12-31' };

const input = (over: Partial<INumberingRuleInput> = {}): INumberingRuleInput => ({
  voucherTypeId: TYPE.id,
  prefix: 'PC',
  pattern: '{PREFIX}{YY}{MM}/{SEQ}',
  seqLength: 4,
  resetCycle: ENumberResetCycle.Monthly,
  startNumber: 1,
  effectiveFrom: '2028-01-01',
  ...over,
});

const stored = (over: Partial<IStoredNumberingRule> = {}): IStoredNumberingRule => ({
  id: 'rule-old',
  prefix: 'PC',
  pattern: '{PREFIX}-{YYYY}-{SEQ}',
  seqLength: 5,
  resetCycle: ENumberResetCycle.Yearly,
  startNumber: 1,
  effectiveFrom: '2027-01-01',
  effectiveTo: null,
  choiceStatus: ENumberingChoiceStatus.Custom,
  lockedAt: null,
  ...over,
});

const state = (over: Partial<INumberingRowState> = {}): INumberingRowState => ({
  voucherType: {
    ...TYPE,
    defaultPrefix: 'PC',
    defaultResetCycle: 'YEARLY',
    suggestedPattern: null,
    suggestedSeqLength: null,
  },
  rules: [],
  suggestion: {
    prefix: 'PC',
    pattern: '{PREFIX}-{YYYY}-{SEQ}',
    seqLength: 5,
    resetCycle: ENumberResetCycle.Yearly,
  },
  isSuggestionLocked: false,
  suggestionLockedAt: null,
  isJournal: false,
  years: [YEAR_2027],
  lastIssuedByCycle: new Map(),
  today: '2026-12-21',
  ...over,
});

const rowOf = (data: Record<string, unknown>): TNumberingRuleRow => ({
  id: 'rule-new',
  voucherTypeId: TYPE.id,
  prefix: 'PC',
  pattern: '{PREFIX}{YY}{MM}/{SEQ}',
  seqLength: 4,
  resetCycle: 'MONTHLY',
  startNumber: 1,
  effectiveFrom: toDateColumn('2028-01-01'),
  effectiveTo: null,
  choiceStatus: 'CUSTOM',
  lockedAt: null,
  ...data,
});

const refusalOf = async (promise: Promise<unknown>): Promise<AppException> => {
  const error: unknown = await promise.catch((caught: unknown) => caught);
  if (!(error instanceof AppException)) {
    throw new Error(`Expected an AppException, got ${String(error)}`);
  }
  return error;
};

describe('NumberingRuleWritesService', () => {
  let tx: {
    numberingRule: Record<
      'create' | 'updateMany' | 'update' | 'deleteMany' | 'findFirst',
      jest.Mock
    >;
    journalEntry: { findFirst: jest.Mock };
    $queryRaw: jest.Mock;
  };
  let readRowState: jest.Mock;
  let auditEntries: IAuditEntry[];
  let service: NumberingRuleWritesService;

  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date('2026-12-21T03:00:00Z'));
    auditEntries = [];
    tx = {
      numberingRule: {
        create: jest.fn((args: { data: Record<string, unknown> }) =>
          Promise.resolve(
            rowOf({ ...args.data, id: `created-${tx.numberingRule.create.mock.calls.length}` }),
          ),
        ),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        update: jest.fn().mockResolvedValue({}),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
        findFirst: jest.fn().mockResolvedValue(null),
      },
      journalEntry: { findFirst: jest.fn().mockResolvedValue(null) },
      $queryRaw: jest.fn().mockResolvedValue([]),
    };
    readRowState = jest.fn().mockResolvedValue(state());
    const ledger = {
      run: jest.fn(
        async (
          _companyId: string,
          _options: unknown,
          work: (client: unknown) => Promise<ILedgerWriteOutcome<unknown>>,
        ) => {
          const outcome = await work(tx);
          auditEntries.push(...outcome.auditEntries);
          return outcome.result;
        },
      ),
    } as unknown as LedgerWriteService;
    service = new NumberingRuleWritesService(ledger, {
      readRowState,
      findTypeName: jest.fn().mockResolvedValue(TYPE.name),
    } as unknown as NumberingReadsService);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('setup (Thiết lập)', () => {
    it('creates the first rule of the type, chosen by the user, with any start number', async () => {
      await service.setup(user, input({ startNumber: 346, effectiveFrom: '2027-01-01' }), context);

      expect(tx.numberingRule.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            companyId: COMPANY,
            voucherTypeId: TYPE.id,
            startNumber: 346,
            effectiveFrom: toDateColumn('2027-01-01'),
            choiceStatus: ENumberingChoiceStatus.Custom,
          }) as unknown,
        }),
      );
      expect(auditEntries.map(({ action }) => action)).toEqual([EAuditAction.Create]);
    });

    it('replaces the unlocked rule of the row', async () => {
      readRowState.mockResolvedValue(state({ rules: [stored()] }));

      await service.setup(user, input({ effectiveFrom: '2027-01-01' }), context);

      expect(tx.numberingRule.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 'rule-old', lockedAt: null } }),
      );
      expect(tx.numberingRule.create).not.toHaveBeenCalled();
      expect(auditEntries.map(({ action }) => action)).toEqual([EAuditAction.Update]);
    });

    it('refuses a locked rule, and a suggestion that gave a number (2a)', async () => {
      readRowState.mockResolvedValue(state({ rules: [stored({ lockedAt: new Date() })] }));
      const locked = await refusalOf(service.setup(user, input(), context));
      expect(locked.code).toBe(EApiErrorCode.NumberingRuleLocked);
      expect(locked.getStatus()).toBe(HttpStatus.CONFLICT);

      readRowState.mockResolvedValue(state({ isSuggestionLocked: true }));
      const suggestion = await refusalOf(service.setup(user, input(), context));
      expect(suggestion.code).toBe(EApiErrorCode.NumberingRuleLocked);
      expect(tx.numberingRule.create).not.toHaveBeenCalled();
    });

    it('refuses an invalid pattern with its issue (5a)', async () => {
      const refusal = await refusalOf(
        service.setup(user, input({ pattern: '{PREFIX}-{YY}{MM}' }), context),
      );
      expect(refusal.code).toBe(EApiErrorCode.NumberingRuleInvalid);
      expect(refusal.mentions).toEqual(['SEQUENCE_MISSING']);
      expect(refusal.getStatus()).toBe(HttpStatus.BAD_REQUEST);
    });

    it('keeps the entry numbers yearly (QT-75)', async () => {
      readRowState.mockResolvedValue(
        state({
          voucherType: null,
          isJournal: true,
          suggestion: { ...state().suggestion, prefix: 'BT' },
        }),
      );
      const refusal = await refusalOf(service.setup(user, input({ voucherTypeId: null }), context));
      expect(refusal.code).toBe(EApiErrorCode.NumberingValueFixed);
    });

    it('checks a rule that follows a locked one as Đổi từ ngày does, and moves the end of the old one', async () => {
      const locked = stored({ lockedAt: new Date(), effectiveTo: '2027-12-31' });
      readRowState.mockResolvedValue(
        state({
          rules: [
            stored({ id: 'rule-next', effectiveFrom: '2028-01-01', resetCycle: 'MONTHLY' }),
            locked,
          ],
        }),
      );
      const wrongDay = await refusalOf(
        service.setup(user, input({ effectiveFrom: '2028-02-01' }), context),
      );
      expect(wrongDay.code).toBe(EApiErrorCode.NumberingNotNextCycle);
      const notOne = await refusalOf(service.setup(user, input({ startNumber: 5 }), context));
      expect(notOne.code).toBe(EApiErrorCode.NumberingValueFixed);

      await service.setup(user, input(), context);
      expect(tx.numberingRule.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'rule-old' },
          data: { effectiveTo: toDateColumn('2027-12-31') },
        }),
      );
    });

    it('turns a clash of the unique index into 5g', async () => {
      tx.numberingRule.create.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('Unique', { code: 'P2002', clientVersion: '6' }),
      );
      const refusal = await refusalOf(
        service.setup(user, input({ effectiveFrom: '2027-01-01' }), context),
      );
      expect(refusal.code).toBe(EApiErrorCode.NumberingEffectiveDateTaken);
      expect(refusal.mentions).toEqual(['Phiếu chi', '01/01/2027']);
    });

    it('starts the first rule of the row on 01/01/2027, also when it replaces it (QT-73 h)', async () => {
      const created = await refusalOf(service.setup(user, input(), context));
      expect(created.code).toBe(EApiErrorCode.NumberingValueFixed);

      readRowState.mockResolvedValue(state({ rules: [stored()] }));
      const replaced = await refusalOf(service.setup(user, input(), context));
      expect(replaced.code).toBe(EApiErrorCode.NumberingValueFixed);
      expect(tx.numberingRule.create).not.toHaveBeenCalled();
      expect(tx.numberingRule.updateMany).not.toHaveBeenCalled();
    });

    it('does not find a voucher type the reads do not find', async () => {
      readRowState.mockRejectedValue(new NotFoundException());
      await expect(service.setup(user, input(), context)).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('changeFromDate (Đổi từ ngày)', () => {
    const lockedYearly = stored({ lockedAt: new Date('2027-01-05T00:00:00Z') });

    it('refuses a rule that gave no number yet', async () => {
      readRowState.mockResolvedValue(state({ rules: [stored()] }));
      const refusal = await refusalOf(service.changeFromDate(user, input(), context));
      expect(refusal.code).toBe(EApiErrorCode.NumberingRuleNotLocked);
    });

    it('answers 5g to a second change to the same day (E29)', async () => {
      readRowState.mockResolvedValue(
        state({ rules: [stored({ id: 'rule-next', effectiveFrom: '2028-01-01' }), lockedYearly] }),
      );
      const refusal = await refusalOf(service.changeFromDate(user, input(), context));
      expect(refusal.code).toBe(EApiErrorCode.NumberingEffectiveDateTaken);
      expect(refusal.mentions).toEqual(['Phiếu chi', '01/01/2028']);
    });

    it('checks 3b before 3a', async () => {
      readRowState.mockResolvedValue(state({ rules: [lockedYearly] }));
      const past = await refusalOf(
        service.changeFromDate(user, input({ effectiveFrom: '2026-12-20' }), context),
      );
      expect(past.code).toBe(EApiErrorCode.NumberingEffectiveDatePast);
      const notNext = await refusalOf(
        service.changeFromDate(user, input({ effectiveFrom: '2028-02-01' }), context),
      );
      expect(notNext.mentions).toEqual([ENumberResetCycle.Yearly, '01/01/2028']);
    });

    it('keeps the start number at 1 (QT-73 e)', async () => {
      readRowState.mockResolvedValue(state({ rules: [lockedYearly] }));
      const refusal = await refusalOf(
        service.changeFromDate(user, input({ startNumber: 5 }), context),
      );
      expect(refusal.code).toBe(EApiErrorCode.NumberingValueFixed);
    });

    it('refuses a first number given already (3c)', async () => {
      readRowState.mockResolvedValue(state({ rules: [lockedYearly] }));
      tx.journalEntry.findFirst.mockResolvedValue({ id: 'entry' });
      const refusal = await refusalOf(service.changeFromDate(user, input(), context));
      expect(refusal.code).toBe(EApiErrorCode.NumberingNumberIssued);
      expect(refusal.mentions).toEqual(['PC2801/0001']);
      expect(tx.journalEntry.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { companyId: COMPANY, documentTypeId: TYPE.id, documentNumber: 'PC2801/0001' },
        }),
      );
    });

    it('ends the old rule the day before and adds the new one', async () => {
      readRowState.mockResolvedValue(state({ rules: [lockedYearly] }));

      await service.changeFromDate(user, input(), context);

      expect(tx.numberingRule.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'rule-old' },
          data: { effectiveTo: toDateColumn('2027-12-31') },
        }),
      );
      expect(tx.numberingRule.create).toHaveBeenCalledTimes(1);
      expect(auditEntries.map(({ action }) => action)).toEqual([
        EAuditAction.Update,
        EAuditAction.Create,
      ]);
    });

    it('writes the locked suggestion down first, ended the day before (E27)', async () => {
      const firstIssuedAt = new Date('2027-01-05T02:00:00Z');
      readRowState.mockResolvedValue(
        state({ isSuggestionLocked: true, suggestionLockedAt: firstIssuedAt }),
      );

      await service.changeFromDate(user, input(), context);

      expect(tx.numberingRule.create).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({
          data: {
            companyId: COMPANY,
            voucherTypeId: TYPE.id,
            prefix: 'PC',
            pattern: '{PREFIX}-{YYYY}-{SEQ}',
            seqLength: 5,
            resetCycle: ENumberResetCycle.Yearly,
            startNumber: 1,
            effectiveFrom: toDateColumn('2027-01-01'),
            effectiveTo: toDateColumn('2027-12-31'),
            choiceStatus: ENumberingChoiceStatus.Suggested,
            lockedAt: firstIssuedAt,
          },
        }),
      );
      expect(tx.numberingRule.create).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({
          data: expect.objectContaining({ choiceStatus: ENumberingChoiceStatus.Custom }) as unknown,
        }),
      );
    });
  });

  describe('changeFromDate checking only (Đổi từ ngày bước 3, before the question)', () => {
    const lockedYearly = stored({ lockedAt: new Date('2027-01-05T00:00:00Z') });
    const checkOnly = { isCheckOnly: true };

    it('refuses as the real call does, in the same order (3b, 3a, 5x, 3c)', async () => {
      readRowState.mockResolvedValue(state({ rules: [lockedYearly] }));
      const past = await refusalOf(
        service.changeFromDate(user, input({ effectiveFrom: '2026-12-20' }), context, checkOnly),
      );
      expect(past.code).toBe(EApiErrorCode.NumberingEffectiveDatePast);
      const fixed = await refusalOf(
        service.changeFromDate(user, input({ startNumber: 5 }), context, checkOnly),
      );
      expect(fixed.code).toBe(EApiErrorCode.NumberingValueFixed);
      tx.journalEntry.findFirst.mockResolvedValue({ id: 'entry' });
      const issued = await refusalOf(service.changeFromDate(user, input(), context, checkOnly));
      expect(issued.code).toBe(EApiErrorCode.NumberingNumberIssued);
    });

    it('refuses a rule that gave no number yet', async () => {
      readRowState.mockResolvedValue(state({ rules: [stored()] }));
      const refusal = await refusalOf(service.changeFromDate(user, input(), context, checkOnly));
      expect(refusal.code).toBe(EApiErrorCode.NumberingRuleNotLocked);
    });

    it('holds the type as the real call does, then writes and logs nothing', async () => {
      readRowState.mockResolvedValue(state({ rules: [lockedYearly] }));

      const row = await service.changeFromDate(user, input(), context, checkOnly);

      expect(tx.$queryRaw).toHaveBeenCalledTimes(1);
      expect(tx.numberingRule.create).not.toHaveBeenCalled();
      expect(tx.numberingRule.update).not.toHaveBeenCalled();
      expect(tx.numberingRule.updateMany).not.toHaveBeenCalled();
      expect(auditEntries).toEqual([]);
      expect(row.rules.map(({ id }) => id)).toEqual(['rule-old']);
    });
  });

  describe('remove (Xóa)', () => {
    const row = rowOf({ id: 'rule-next', effectiveFrom: toDateColumn('2028-01-01') });

    it('does not find a rule of another company (R45)', async () => {
      await expect(service.remove(user, 'rule-x', context)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(tx.numberingRule.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 'rule-x', companyId: COMPANY } }),
      );
    });

    it('refuses a rule that gave a number (Xóa 2a)', async () => {
      tx.numberingRule.findFirst.mockResolvedValueOnce({ ...row, lockedAt: new Date() });
      const refusal = await refusalOf(service.remove(user, 'rule-next', context));
      expect(refusal.code).toBe(EApiErrorCode.NumberingRuleInUse);
      expect(tx.numberingRule.deleteMany).not.toHaveBeenCalled();
    });

    it('deletes the rule and lets the one it replaced go on', async () => {
      const previous = rowOf({
        id: 'rule-old',
        effectiveFrom: toDateColumn('2027-01-01'),
        effectiveTo: toDateColumn('2027-12-31'),
        lockedAt: new Date(),
      });
      tx.numberingRule.findFirst.mockResolvedValueOnce(row).mockResolvedValueOnce(previous);

      await service.remove(user, 'rule-next', context);

      expect(tx.numberingRule.deleteMany).toHaveBeenCalledWith({
        where: { id: 'rule-next', lockedAt: null },
      });
      expect(tx.numberingRule.findFirst).toHaveBeenLastCalledWith(
        expect.objectContaining({
          where: {
            companyId: COMPANY,
            voucherTypeId: TYPE.id,
            effectiveTo: toDateColumn('2027-12-31'),
          },
        }),
      );
      expect(tx.numberingRule.update).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 'rule-old' }, data: { effectiveTo: null } }),
      );
      expect(auditEntries.map(({ action }) => action)).toEqual([
        EAuditAction.Delete,
        EAuditAction.Update,
      ]);
    });

    it('holds the type before it reads the rule, as Thiết lập does (type before rules)', async () => {
      tx.numberingRule.findFirst.mockResolvedValueOnce(row);

      await service.remove(user, 'rule-next', context);

      const [holdOrder] = tx.$queryRaw.mock.invocationCallOrder;
      const [readOrder] = tx.numberingRule.findFirst.mock.invocationCallOrder;
      expect(holdOrder).toBeLessThan(readOrder ?? 0);
      expect(tx.$queryRaw).toHaveBeenCalledTimes(1);
    });
  });
});
