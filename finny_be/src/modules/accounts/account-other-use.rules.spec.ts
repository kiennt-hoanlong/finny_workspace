import { Prisma } from '@prisma/client';
import { ACCOUNT_OTHER_USES, isAccountUsedElsewhere } from './account-other-use.rules';

const NONE = Object.fromEntries(
  Object.keys(ACCOUNT_OTHER_USES).map((relation) => [relation, 0]),
) as Record<keyof typeof ACCOUNT_OTHER_USES, number>;

describe('isAccountUsedElsewhere (UC 4.2 xóa 3a before 3b)', () => {
  it('R51d: nothing but a cash source points to the account', () => {
    expect(isAccountUsedElsewhere(NONE)).toBe(false);
  });

  it.each(['suggestedForExpenseItems', 'journalEntryLines', 'defaultAccounts'] as const)(
    'R103: one row of %s is a use',
    (relation) => {
      expect(isAccountUsedElsewhere({ ...NONE, [relation]: 1 })).toBe(true);
    },
  );

  it('names every relation of the model Account: a new one has to be added here', () => {
    const model = Prisma.dmmf.datamodel.models.find(({ name }) => name === 'Account');
    const relations = (model?.fields ?? [])
      .filter(({ kind, isList }) => kind === 'object' && isList)
      .map(({ name }) => name);

    // The children are refused before, the cash sources have a rule of their own.
    expect([...Object.keys(ACCOUNT_OTHER_USES), 'children', 'cashSources'].sort()).toEqual(
      relations.sort(),
    );
  });
});
