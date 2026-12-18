import { EApiErrorCode } from '@finny/shared';
import { CashSourceStatus } from '@prisma/client';
import { findCashSourceUse } from './account-cash-use.rules';

const HL = 'hl';
const MD = 'md';
const source = (
  code: string,
  companyId: string,
  status: CashSourceStatus,
  hasPendingReactivation = false,
) => ({ code, companyId, status, hasPendingReactivation });

describe('findCashSourceUse (UC 4.2 nhánh 1c, issue #19)', () => {
  it('blocks a stop while an active source uses the account, naming it (R80)', () => {
    expect(
      findCashSourceUse(
        '1121',
        [source('VCB-HL', HL, CashSourceStatus.ACTIVE)],
        new Set([HL]),
        true,
      ),
    ).toEqual({ code: EApiErrorCode.AccountUsedByCashSource, mentions: ['1121', 'VCB-HL'] });
  });

  it('only counts the sources of a company the viewer does not see (R81)', () => {
    expect(
      findCashSourceUse(
        '1121',
        [
          source('VCB-MD', MD, CashSourceStatus.ACTIVE),
          source('TCB-MD', MD, CashSourceStatus.ACTIVE),
        ],
        new Set([HL]),
        true,
      ),
    ).toEqual({ code: EApiErrorCode.AccountUsedByCashSource, mentions: ['1121', '2'] });
  });

  it('blocks a stop or a deletion while a source waits for the CEO (#25 câu 9, R51d)', () => {
    const pending = [source('VCB-HL', HL, CashSourceStatus.PENDING)];
    expect(findCashSourceUse('1121', pending, new Set([HL]), true)).toEqual({
      code: EApiErrorCode.AccountUsedByPendingCashSource,
      mentions: ['1121', 'VCB-HL'],
    });
    expect(findCashSourceUse('1121', pending, new Set([HL]), false)?.code).toBe(
      EApiErrorCode.AccountUsedByPendingCashSource,
    );
    expect(
      findCashSourceUse(
        '1121',
        [source('TCB-HL', HL, CashSourceStatus.INACTIVE, true)],
        new Set([HL]),
        true,
      )?.code,
    ).toBe(EApiErrorCode.AccountUsedByPendingCashSource);
  });

  it('lets an inactive source with nothing pending pass, and a deletion leaves active ones to the foreign key', () => {
    expect(
      findCashSourceUse(
        '1121',
        [source('TCB-HL', HL, CashSourceStatus.INACTIVE)],
        new Set([HL]),
        true,
      ),
    ).toBeNull();
    expect(
      findCashSourceUse(
        '1121',
        [source('VCB-HL', HL, CashSourceStatus.ACTIVE)],
        new Set([HL]),
        false,
      ),
    ).toBeNull();
  });
});
