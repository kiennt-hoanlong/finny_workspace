import { PARTNER_RECEIVABLE_ACCOUNT_PATTERN } from '@finny/shared';

import { settingAccountFixtures } from '@/test-utils';

import { composeSettingAccountOptions } from './setting-accounts';

const compose = (over: Partial<Parameters<typeof composeSettingAccountOptions>[0]> = {}) =>
  composeSettingAccountOptions({
    accounts: settingAccountFixtures,
    pattern: PARTNER_RECEIVABLE_ACCOUNT_PATTERN,
    suggestedLabel: 'Gợi ý',
    code: '',
    ...over,
  }).map(({ code, group }) => [code, group]);

describe('composeSettingAccountOptions (UC 4.7 bước 2)', () => {
  it('puts 131 and those under it first, under "Gợi ý", then every other account by code', () => {
    expect(compose()).toEqual([
      ['131', 'Gợi ý'],
      ['1311', 'Gợi ý'],
      ['1121', undefined],
      ['331', undefined],
      ['3311', undefined],
    ]);
    expect(compose({ code: '1311' })).toEqual(compose());
  });

  it('keeps the one saved that is out of use, or not read yet', () => {
    expect(compose({ code: '1319' }).slice(0, 2)).toEqual([
      ['1319', 'Gợi ý'],
      ['131', 'Gợi ý'],
    ]);
    expect(compose({ accounts: [], code: '1311' })).toEqual([['1311', 'Gợi ý']]);
  });
});
