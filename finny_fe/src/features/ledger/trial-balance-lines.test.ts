import { trialBalanceFixture } from '@/test-utils';

import { getTrialBalanceLines } from './trial-balance-lines';

import type { ITrialBalanceRow } from '@finny/shared';

const { rows } = trialBalanceFixture;
const codes = (openIds: string[], of: readonly ITrialBalanceRow[] = rows): string[] =>
  getTrialBalanceLines(of, new Set(openIds)).map(
    ({ row, kind, depth }) => `${row.account.code} ${kind} ${depth}`,
  );

describe('getTrialBalanceLines', () => {
  it('starts with every parent closed: only the top of the tree', () => {
    expect(codes([])).toEqual([
      '111 leaf 0',
      '112 collapsed 0',
      '131 leaf 0',
      '133 leaf 0',
      '141 leaf 0',
      '331 leaf 0',
      '333 collapsed 0',
      '411 collapsed 0',
      '421 collapsed 0',
      '642 collapsed 0',
    ]);
  });

  it('shows the children of an open parent, one step in, in the order the server gives', () => {
    expect(codes(['acc-642']).slice(-3)).toEqual(['642 expanded 0', '6423 leaf 1', '6427 leaf 1']);
    expect(codes(['acc-112']).slice(0, 4)).toEqual([
      '111 leaf 0',
      '112 expanded 0',
      '1121 leaf 1',
      '1122 leaf 1',
    ]);
  });

  it('hides a row while any account above it is closed', () => {
    const deep: ITrialBalanceRow[] = rows.flatMap((row) =>
      row.account.code === '6427'
        ? [
            row,
            {
              ...row,
              account: { id: 'acc-64271', code: '64271', name: 'Điện' },
              parentId: row.account.id,
              level: 3,
            },
          ]
        : [row],
    );

    expect(codes(['acc-6427'], deep).slice(-1)).toEqual(['642 collapsed 0']);
    expect(codes(['acc-642', 'acc-6427'], deep).slice(-4)).toEqual([
      '642 expanded 0',
      '6423 leaf 1',
      '6427 expanded 1',
      '64271 leaf 2',
    ]);
  });

  it('stands a row whose parent did not come at the top rather than out of reach', () => {
    const orphans = rows.filter((row) => row.account.code !== '642');

    expect(codes([], orphans).slice(-2)).toEqual(['6423 leaf 0', '6427 leaf 0']);
  });
});
