import { EAccountPostingBlock } from '@finny/shared';
import { IAccountUse } from '../accounts/account-usability.rules';
import {
  checkSavedChoice,
  EMisaLookupMiss,
  EMisaSaveRefusal,
  lookUpRow,
} from './misa-account-lookup.rules';

const use = (code: string, rest: Partial<IAccountUse> = {}): IAccountUse => ({
  id: code,
  code,
  name: `Tài khoản ${code}`,
  ownerName: null,
  block: null,
  substituteCode: null,
  ...rest,
});

describe('looking up an old MISA account for an entry typed in (QT-30 f)', () => {
  const chart = new Map([
    ['5111', use('5111')],
    ['5113', use('5113', { block: EAccountPostingBlock.Inactive })],
    ['1361', use('1361', { block: EAccountPostingBlock.PostingLocked })],
    ['6417', use('6417', { block: EAccountPostingBlock.NotLeaf })],
  ]);

  it('H17 gives the account of the row', () => {
    expect(lookUpRow({ finnyAccountId: '5111' }, chart)).toEqual({
      account: { id: '5111', code: '5111', name: 'Tài khoản 5111' },
      miss: null,
    });
  });

  it.each([
    ['R36 a code outside the list', undefined, EMisaLookupMiss.CodeUnknown],
    ['R37 a row without an account', { finnyAccountId: null }, EMisaLookupMiss.NoAccount],
    ['R38 a stopped account', { finnyAccountId: '5113' }, EMisaLookupMiss.Inactive],
    ['E33, R39 a locked account', { finnyAccountId: '1361' }, EMisaLookupMiss.PostingLocked],
    ['E34, R40 an account with children', { finnyAccountId: '6417' }, EMisaLookupMiss.NotLeaf],
  ])('%s gives no account and one reason', (_, row, miss) => {
    expect(lookUpRow(row, chart)).toEqual({ account: null, miss });
  });
});

describe('keeping the account chosen for an entry (QT-30 g)', () => {
  const ROW = { id: 'row-6421' };

  it('H18 keeps a shared account that can be posted to', () => {
    const account = use('3341');

    expect(checkSavedChoice(ROW, account)).toEqual({ row: ROW, account, refusal: null });
  });

  it.each([
    ['R42 a known code', ROW],
    ['R48 a code outside the list', null],
  ])('refuses an own account first, with its company: %s', (_, row) => {
    expect(checkSavedChoice(row, use('64171', { ownerName: 'Hoàn Long' })).refusal).toEqual({
      reason: EMisaSaveRefusal.OwnAccount,
      companyName: 'Hoàn Long',
    });
  });

  it('R43 then a code outside the list', () => {
    expect(checkSavedChoice(null, use('5111')).refusal).toEqual({
      reason: EMisaSaveRefusal.CodeUnknown,
      companyName: null,
    });
  });

  it.each([
    ['R44 to R46 blocked', use('112', { block: EAccountPostingBlock.NotLeaf })],
    ['R47 not seen by the company', undefined],
  ])('%s: unusable, naming no company', (_, account) => {
    expect(checkSavedChoice(ROW, account).refusal).toEqual({
      reason: EMisaSaveRefusal.AccountUnusable,
      companyName: null,
    });
  });
});
