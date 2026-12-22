import { EApiErrorCode, EExpenseItemStatus } from '@finny/shared';
import { findExpenseItemUse } from './account-expense-use.rules';

const { Active, Inactive, NotActivated } = EExpenseItemStatus;

describe('findExpenseItemUse (UC 4.2 nhánh 1c)', () => {
  it('R54 refuses to stop an account an active item suggests, naming the items', () => {
    expect(
      findExpenseItemUse('6427', [
        { code: 'VP-THUE', status: Active },
        { code: 'VP-DIEN', status: Active },
        { code: 'VP-CU', status: Inactive },
      ]),
    ).toEqual({
      code: EApiErrorCode.AccountUsedByExpenseItem,
      mentions: ['6427', 'VP-THUE', 'VP-DIEN'],
    });
  });

  it('H20, E23 lets an account go when only stopped or new items suggest it', () => {
    expect(
      findExpenseItemUse('6427', [
        { code: 'VP-CU', status: Inactive },
        { code: 'VP-DIEN', status: NotActivated },
      ]),
    ).toBeNull();
  });

  it('lets an account no item suggests go', () => {
    expect(findExpenseItemUse('6427', [])).toBeNull();
  });
});
