import {
  EAccountPostingBlock,
  EApiErrorCode,
  EMisaAccountFilter,
  filterMisaAccounts,
} from '@finny/shared';
import { IAccountUse } from '../accounts/account-usability.rules';
import { checkFinnyAccount } from './misa-account.rules';

const use = (code: string, rest: Partial<IAccountUse> = {}): [string, IAccountUse] => [
  code,
  {
    id: code,
    code,
    name: `Tài khoản ${code}`,
    ownerName: null,
    block: null,
    substituteCode: null,
    ...rest,
  },
];

describe('the Finny account chosen for a row (UC 4.6 3a, 3b)', () => {
  const chart = new Map([
    use('5111'),
    use('112', { block: EAccountPostingBlock.NotLeaf, substituteCode: '1121' }),
    use('5113', { block: EAccountPostingBlock.Inactive }),
    use('1361', { block: EAccountPostingBlock.PostingLocked }),
    use('64171', { ownerName: 'Hoàn Long' }),
  ]);
  const errorOf = (id: string | null) => checkFinnyAccount('5118', id, chart).error;

  it('takes a shared account that can be posted to', () => {
    expect(checkFinnyAccount('5118', '5111', chart)).toEqual({
      account: chart.get('5111'),
      error: null,
    });
  });

  it.each([null, ''])('R01 to R03 3b: %j names the row', (id) => {
    expect(errorOf(id)).toEqual({
      field: 'finnyAccountId',
      code: EApiErrorCode.MisaAccountFinnyRequired,
      mentions: ['5118'],
    });
  });

  it.each([
    ['112', ['112', '1121']],
    ['5113', ['5113']],
    ['1361', ['1361']],
    ['64171', ['64171']],
  ])('R04, R06 to R08 3a: %s is refused, quoting %j', (id, mentions) => {
    expect(errorOf(id)).toEqual({
      field: 'finnyAccountId',
      code: EApiErrorCode.MisaAccountFinnyUnusable,
      mentions,
    });
  });

  it('R05, R09 3a: an account the company does not see is refused without its code', () => {
    expect(errorOf('own-of-mindra')).toEqual({
      field: 'finnyAccountId',
      code: EApiErrorCode.MisaAccountFinnyUnusable,
      mentions: [],
    });
  });
});

describe('the rows a filter shows (bước 2)', () => {
  const EDITED = new Date('2027-01-08T02:15:00Z');
  const rows = [
    {
      code: '3385',
      name: 'Bảo hiểm thất nghiệp',
      finnyAccount: { code: '3386', name: 'Bảo hiểm thất nghiệp' },
      editedAt: null,
    },
    {
      code: '3386',
      name: 'Nhận ký quỹ, ký cược',
      finnyAccount: { code: '344', name: 'Nhận ký quỹ' },
      editedAt: null,
    },
    { code: '334', name: 'Phải trả người lao động', finnyAccount: null, editedAt: null },
    {
      code: '5118',
      name: 'Doanh thu khác',
      finnyAccount: { code: '5111', name: 'Doanh thu bán hàng hóa' },
      editedAt: EDITED,
    },
  ];
  const codes = (filter: Parameters<typeof filterMisaAccounts>[1]) =>
    filterMisaAccounts(rows, filter).map(({ code }) => code);

  it('H01 shows every row without a filter', () => {
    expect(codes({})).toEqual(['3385', '3386', '334', '5118']);
  });

  it('H03, E05 finds the name of either account, marks, case and spaces ignored', () => {
    expect(codes({ q: 'bao hiem that' })).toEqual(['3385']);
    expect(codes({ q: '  BẢO hiểm  THẤT ' })).toEqual(['3385']);
    expect(codes({ q: 'ban hang' })).toEqual(['5118']);
  });

  it('H04 finds the code of either account', () => {
    expect(codes({ q: '3386' })).toEqual(['3385', '3386']);
  });

  it('H05, H11 keeps the rows without an account, or those somebody changed', () => {
    expect(codes({ show: EMisaAccountFilter.Missing })).toEqual(['334']);
    expect(codes({ show: EMisaAccountFilter.Edited })).toEqual(['5118']);
  });

  it('E06 applies the search and the filter together', () => {
    expect(codes({ q: '33', show: EMisaAccountFilter.Missing })).toEqual(['334']);
  });

  it('R27, R28 finds nothing for an unknown word, nor for % and _', () => {
    expect(codes({ q: 'zzz' })).toEqual([]);
    expect(codes({ q: '%_' })).toEqual([]);
  });
});
