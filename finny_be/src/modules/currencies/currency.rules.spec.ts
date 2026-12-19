import { EApiErrorCode } from '@finny/shared';
import { CashSourceStatus } from '@prisma/client';
import {
  findCreateConflict,
  findDeactivateConflict,
  findDeleteConflict,
  findUpdateConflict,
} from './currency.rules';

const usd = { code: 'USD', isBase: false, decimals: 2 };
const vnd = { code: 'VND', isBase: true, decimals: 0 };

describe('currency rules (FIN-02 UC 4.13)', () => {
  describe('findCreateConflict', () => {
    it('lets a currency in without the base mark', () => {
      expect(findCreateConflict({ code: 'USD', isBase: false })).toBeNull();
    });

    it('refuses the base mark on another currency than VND (2b, R06)', () => {
      expect(findCreateConflict({ code: 'CNY', isBase: true })).toEqual({
        code: EApiErrorCode.CurrencyBaseOnlyVnd,
        mentions: [],
      });
    });
  });

  describe('findUpdateConflict', () => {
    it('lets the name and decimals of an unused currency change (H03)', () => {
      expect(findUpdateConflict(usd, false, { decimals: 0, isBase: false })).toBeNull();
    });

    it('refuses the base mark on USD (2b, R06)', () => {
      expect(findUpdateConflict(usd, false, { decimals: 2, isBase: true })?.code).toBe(
        EApiErrorCode.CurrencyBaseOnlyVnd,
      );
    });

    it('refuses taking the base mark off VND (issue #25 câu 2, R15)', () => {
      expect(findUpdateConflict(vnd, false, { decimals: 0, isBase: false })?.code).toBe(
        EApiErrorCode.CurrencyBaseFlagLocked,
      );
    });

    it('refuses new decimals on a used currency, naming it (issue #25 câu 4, R10)', () => {
      expect(findUpdateConflict(usd, true, { decimals: 0, isBase: false })).toEqual({
        code: EApiErrorCode.CurrencyDecimalsLocked,
        mentions: ['USD'],
      });
    });

    it('refuses another code, the code never changes (issue #25 câu 3, R16)', () => {
      expect(
        findUpdateConflict(usd, false, { code: 'EUX', decimals: 2, isBase: false })?.code,
      ).toBe(EApiErrorCode.CurrencyCodeLocked);
      expect(
        findUpdateConflict(usd, false, { code: 'USD', decimals: 2, isBase: false }),
      ).toBeNull();
    });

    it('lets a used currency keep its decimals while its name changes', () => {
      expect(findUpdateConflict(usd, true, { decimals: 2, isBase: false })).toBeNull();
    });
  });

  describe('findDeactivateConflict', () => {
    const source = (
      code: string,
      status: CashSourceStatus,
      hasPendingReactivation = false,
    ): { code: string; status: CashSourceStatus; hasPendingReactivation: boolean } => ({
      code,
      status,
      hasPendingReactivation,
    });

    it('refuses VND (2c, R07)', () => {
      expect(findDeactivateConflict(vnd, [])?.code).toBe(
        EApiErrorCode.CurrencyBaseCannotDeactivate,
      );
    });

    it('refuses while an active cash source uses it, naming the source (2g, R08)', () => {
      expect(findDeactivateConflict(usd, [source('VCB-USD', CashSourceStatus.ACTIVE)])).toEqual({
        code: EApiErrorCode.CurrencyUsedByActiveCashSource,
        mentions: ['USD', 'VCB-USD'],
      });
    });

    it('refuses while a new cash source waits for the CEO (issue #19, R08b)', () => {
      expect(findDeactivateConflict(usd, [source('VCB-USD', CashSourceStatus.PENDING)])).toEqual({
        code: EApiErrorCode.CurrencyUsedByPendingCashSource,
        mentions: ['USD', 'VCB-USD'],
      });
    });

    it('refuses while an inactive source waits to be used again (issue #19, R08c)', () => {
      expect(
        findDeactivateConflict(usd, [source('TCB-USD', CashSourceStatus.INACTIVE, true)])?.code,
      ).toBe(EApiErrorCode.CurrencyUsedByPendingCashSource);
    });

    it('lets it go when its only source is inactive with nothing pending (issue #19, E06)', () => {
      expect(
        findDeactivateConflict(usd, [source('TCB-USD', CashSourceStatus.INACTIVE)]),
      ).toBeNull();
    });

    it('names the active source first when there are both', () => {
      expect(
        findDeactivateConflict(usd, [
          source('VCB2-USD', CashSourceStatus.PENDING),
          source('VCB-USD', CashSourceStatus.ACTIVE),
        ]),
      ).toEqual({
        code: EApiErrorCode.CurrencyUsedByActiveCashSource,
        mentions: ['USD', 'VCB-USD'],
      });
    });
  });

  describe('findDeleteConflict', () => {
    it('refuses VND even unused (issue #25 câu 1, R14)', () => {
      expect(findDeleteConflict(vnd, false)?.code).toBe(EApiErrorCode.CurrencyBaseCannotDelete);
    });

    it('refuses a used currency (2d, R09)', () => {
      expect(findDeleteConflict(usd, true)?.code).toBe(EApiErrorCode.CurrencyInUse);
    });

    it('lets an unused currency go (H05)', () => {
      expect(findDeleteConflict(usd, false)).toBeNull();
    });
  });
});
