import { makeAccount } from '@/test-utils';

import { composeSharedAccountChoices } from './shared-account-choices';

const ACCOUNTS = [
  makeAccount({ id: 'a-3411', code: '3411', parentId: 'a-341' }),
  makeAccount({ id: 'a-341', code: '341', parentId: null }),
  makeAccount({ id: 'a-own', code: '64171', isOwn: true }),
  makeAccount({ id: 'a-off', code: '1368', status: 'INACTIVE' }),
];

const codesOf = (keptId: string | null): string[] =>
  composeSharedAccountChoices(ACCOUNTS, keptId).map(({ code }) => code);

describe('composeSharedAccountChoices (QT-04)', () => {
  it('E30, E52 offers shared accounts in use at every level, by number', () => {
    expect(codesOf(null)).toEqual(['341', '3411']);
  });

  it('E53, E54 keeps the stopped account the row holds', () => {
    expect(codesOf('a-off')).toEqual(['1368', '341', '3411']);
  });
});
