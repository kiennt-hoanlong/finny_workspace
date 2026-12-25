import { EApiErrorCode } from '@finny/shared';
import { CashSourceStatus } from '@prisma/client';
import { findCashSourceUse, findParentCashUse } from './account-cash-use.rules';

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

  it('R102: with an active source and one waiting, a stop names the active one', () => {
    const both = [
      source('VCB9-HL', HL, CashSourceStatus.PENDING),
      source('VCB-HL', HL, CashSourceStatus.ACTIVE),
    ];
    expect(findCashSourceUse('1121', both, new Set([HL]), true)).toEqual({
      code: EApiErrorCode.AccountUsedByCashSource,
      mentions: ['1121', 'VCB-HL'],
    });
  });

  it('QT-60 e: only counts either kind for a viewer without View at their company', () => {
    const active = source('VCB-MD', MD, CashSourceStatus.ACTIVE);
    const pending = source('VCB9-MD', MD, CashSourceStatus.PENDING);
    expect(findCashSourceUse('1121', [pending, active], new Set([HL]), true)).toEqual({
      code: EApiErrorCode.AccountUsedByCashSource,
      mentions: ['1121', '1'],
    });
    expect(findCashSourceUse('1121', [pending], new Set([HL]), false)).toEqual({
      code: EApiErrorCode.AccountUsedByPendingCashSource,
      mentions: ['1121', '1'],
    });
  });

  it.each([CashSourceStatus.ACTIVE, CashSourceStatus.INACTIVE])(
    'R103: a deletion with a source waiting and one %s leaves it to the foreign key (3a)',
    (status) => {
      const both = [source('VCB9-HL', HL, CashSourceStatus.PENDING), source('VCB-HL', HL, status)];
      expect(findCashSourceUse('1121', both, new Set([HL]), false)).toBeNull();
    },
  );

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

describe('findParentCashUse (UC 4.2 nhánh 4d1, QT-09 c)', () => {
  const { ACTIVE, INACTIVE, PENDING } = CashSourceStatus;

  it('H05, E09 names the sources in use and those waiting for the CEO', () => {
    const sources = [
      source('TCB-HL', HL, INACTIVE, true),
      source('TM-HL', HL, INACTIVE),
      source('VCB-HL', HL, ACTIVE),
      source('VCB9-HL', HL, PENDING),
    ];

    expect(findParentCashUse('1121', sources, new Set([HL]))).toEqual({
      code: EApiErrorCode.AccountParentUsedByCashSource,
      mentions: ['1121', 'TCB-HL', 'VCB-HL', 'VCB9-HL'],
    });
  });

  it('E11 only counts them when one is of a company the viewer does not see', () => {
    const sources = [source('VCB-HL', HL, ACTIVE), source('VCB-MD', MD, ACTIVE)];

    expect(findParentCashUse('1121', sources, new Set([HL]))?.mentions).toEqual(['1121', '2']);
  });

  it('E10 a source out of use keeps nothing', () => {
    expect(findParentCashUse('1121', [source('TM-HL', HL, INACTIVE)], new Set([HL]))).toBeNull();
  });
});
