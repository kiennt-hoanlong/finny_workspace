import { EBalanceNature } from '@finny/shared';

import { makeAccount } from '@/test-utils';

import { getChildFormDefaults } from './account-view';
import { accountCreateFormSchema } from './schemas';

const DEFAULTS = getChildFormDefaults(makeAccount({ code: '641', parentId: null, level: 1 }));

describe('accountCreateFormSchema (Bảng 4.2 dòng 9; FIN-01 mục 6 dòng 8)', () => {
  it('US-01 H86 asks for the balance beside the other empty fields', () => {
    const values = { ...DEFAULTS, code: '', name: '', balanceNature: '' };
    const { error } = accountCreateFormSchema.safeParse(values);
    const messages = error?.issues.map(({ message }) => message);
    expect(messages).toEqual(
      expect.arrayContaining(['error.codeRequired', 'error.nameRequired', 'error.balanceRequired']),
    );
    expect(new Set(error?.issues.map(({ path }) => path[0])).size).toBe(3);
  });

  it('gives the balance chosen', () => {
    const values = {
      ...DEFAULTS,
      code: '6418',
      name: 'Chi phí khác',
      balanceNature: EBalanceNature.Debit,
    };
    expect(accountCreateFormSchema.parse(values).balanceNature).toBe(EBalanceNature.Debit);
  });
});
