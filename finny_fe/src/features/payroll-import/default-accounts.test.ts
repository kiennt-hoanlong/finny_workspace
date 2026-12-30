import { EPayrollImportAccount } from '@finny/shared';

import { payrollAccountFixtures, payrollAccountIdFixtures } from '@/test-utils';

import { pickDefaultAccounts } from './default-accounts';

import type { ILookupOption } from '@mindra-ui';

const toOption = ({ id, code, name }: Omit<ILookupOption, 'value'> & { id: string }) => ({
  value: id,
  code,
  name,
});

const defaults = payrollAccountFixtures.map(toOption);
const { SocialInsurance } = EPayrollImportAccount;

describe('pickDefaultAccounts', () => {
  it('fills the eight boxes in with the accounts of UC 4.16, whatever else the chart has', () => {
    const others = [
      { value: 'acc-111', code: '111', name: 'Tiền mặt' },
      // One under 3383 is not 3383.
      { value: 'acc-33831', code: '33831', name: 'Bảo hiểm xã hội phải nộp' },
    ];

    expect(pickDefaultAccounts([...others, ...defaults])).toEqual(payrollAccountIdFixtures);
  });

  it('leaves the box empty of an account that takes no entry any more', () => {
    const divided = { value: 'acc-33831', code: '33831', name: 'Bảo hiểm xã hội phải nộp' };
    const options = defaults.map((option) => (option.code === '3383' ? divided : option));

    expect(pickDefaultAccounts(options)).toEqual({
      ...payrollAccountIdFixtures,
      [SocialInsurance]: null,
    });
  });

  it('leaves every box empty for a chart that has none of them', () => {
    expect(new Set(Object.values(pickDefaultAccounts([])))).toEqual(new Set([null]));
  });
});
