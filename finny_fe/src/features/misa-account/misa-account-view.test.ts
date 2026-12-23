import { ECatalogStatus, MISA_ACCOUNT_PAGE_SIZE } from '@finny/shared';

import { makeAccount, makeMisaAccount, makeMisaTarget } from '@/test-utils';

import {
  countMissing,
  findRowAfterEdit,
  getFinnyAccountChoices,
  getMisaAccountPage,
  resolveMisaAccountPage,
  sortMisaAccounts,
} from './misa-account-view';

import type { IMisaAccount } from '@finny/shared';

const row = (code: string, finnyCode: string | null = null, rest: Partial<IMisaAccount> = {}) =>
  makeMisaAccount({
    code,
    name: `MISA ${code}`,
    finnyAccount: finnyCode === null ? null : makeMisaTarget(finnyCode),
    ...rest,
  });

const codesOf = (rows: readonly IMisaAccount[]) => rows.map(({ code }) => code);

/** `count` rows by code, none with an account. */
const manyRows = (count: number) =>
  Array.from({ length: count }, (_, index) => row(String(1000 + index)));

describe('the order of the rows (bước 1, 2.3 dòng 7)', () => {
  const rows = [row('111', '111'), row('1111', '1111'), row('112', '9'), row('334'), row('229')];

  it('H01 puts the rows without an account first, each part by code', () => {
    expect(codesOf(sortMisaAccounts(rows, null, 'asc'))).toEqual([
      '229',
      '334',
      '111',
      '1111',
      '112',
    ]);
  });

  it('E04 sorts by the column pressed, up then down', () => {
    expect(codesOf(sortMisaAccounts(rows, 'finnyCode', 'asc'))).toEqual([
      '229',
      '334',
      '111',
      '1111',
      '112',
    ]);
    expect(codesOf(sortMisaAccounts(rows, 'finnyCode', 'desc'))).toEqual([
      '112',
      '1111',
      '111',
      '229',
      '334',
    ]);
    expect(codesOf(sortMisaAccounts(rows, 'code', 'asc'))).toEqual([
      '111',
      '1111',
      '112',
      '229',
      '334',
    ]);
  });

  it('sorts by the time of the change', () => {
    const edited = [
      row('1', null, { editedAt: '2027-01-08T02:15:00.000Z' }),
      row('2', null, { editedAt: '2027-01-07T02:15:00.000Z' }),
    ];

    expect(codesOf(sortMisaAccounts(edited, 'editedAt', 'asc'))).toEqual(['2', '1']);
  });
});

describe('pages of 50 rows (2.3 dòng 7)', () => {
  it('E03 keeps 50 rows on one page, and gives the 51st one of its own', () => {
    expect(getMisaAccountPage(manyRows(50), 1)).toHaveLength(MISA_ACCOUNT_PAGE_SIZE);
    expect(resolveMisaAccountPage(2, manyRows(50), null)).toBe(1);
    expect(resolveMisaAccountPage(2, manyRows(51), null)).toBe(2);
    expect(getMisaAccountPage(manyRows(51), 2)).toHaveLength(1);
  });

  it('E01, E02 118 rows make three pages, and a page outside them goes to the nearest', () => {
    const rows = manyRows(118);

    expect([1, 2, 3].map((page) => getMisaAccountPage(rows, page).length)).toEqual([50, 50, 18]);
    expect(resolveMisaAccountPage(4, rows, null)).toBe(3);
    expect(resolveMisaAccountPage(0, rows, null)).toBe(1);
  });

  it('E18 opens on the page of the selected row when none is asked for', () => {
    const rows = manyRows(118);

    expect(resolveMisaAccountPage(null, rows, rows[60]?.id ?? null)).toBe(2);
    expect(resolveMisaAccountPage(null, rows, null)).toBe(1);
  });
});

describe('the row selected after a save (bước 4, issue #67)', () => {
  const [a, b, c] = [row('1'), row('2'), row('3')];

  it('H06, E15, E16 is the row changed while the list still shows it', () => {
    expect(findRowAfterEdit([a, b, c], [a, b, c], b.id)).toBe(b.id);
  });

  it('E14, E17 is the row below once it left', () => {
    expect(findRowAfterEdit([a, b, c], [a, c], b.id)).toBe(c.id);
  });

  it('E43 is the row above when it was the last', () => {
    expect(findRowAfterEdit([a, b, c], [a, b], c.id)).toBe(b.id);
  });

  it('skips the rows that left meanwhile, below then above', () => {
    const d = row('4');

    expect(findRowAfterEdit([a, b, c, d], [a, d], b.id)).toBe(d.id);
    expect(findRowAfterEdit([a, b, c, d], [a], c.id)).toBe(a.id);
  });

  it('E44 is none once the list is empty', () => {
    expect(findRowAfterEdit([a], [], a.id)).toBeNull();
  });

  it('E45 at the end of page one the row below comes up to it', () => {
    const before = manyRows(60);
    const edited = before[49]?.id ?? '';
    const after = before.filter(({ id }) => id !== edited);

    const selected = findRowAfterEdit(before, after, edited);

    expect(selected).toBe(before[50]?.id);
    expect(resolveMisaAccountPage(null, after, selected)).toBe(1);
    expect(getMisaAccountPage(after, 1).at(-1)?.id).toBe(selected);
  });

  it('E46 the last page left empty goes back to the page before', () => {
    const before = manyRows(51);
    const edited = before[50]?.id ?? '';
    const after = before.slice(0, 50);

    const selected = findRowAfterEdit(before, after, edited);

    expect(selected).toBe(before[49]?.id);
    expect(resolveMisaAccountPage(null, after, selected)).toBe(1);
  });
});

it('H01, E19 counts the rows without an account', () => {
  expect(countMissing([row('1'), row('2', '111'), row('3')])).toBe(2);
});

it('H07, E11 offers the shared accounts in use that can be posted to and are not locked', () => {
  const account = (code: string, rest = {}) => makeAccount({ id: `a-${code}`, code, ...rest });

  const choices = getFinnyAccountChoices([
    account('112', { isPostable: false }),
    account('1121'),
    account('1361', { postingLocked: true }),
    account('4111'),
    account('5113', { status: ECatalogStatus.Inactive }),
    account('64171', { isOwn: true }),
  ]);

  expect(choices.map(({ code }) => code)).toEqual(['1121', '4111']);
  expect(choices[0]).toEqual({
    value: 'a-1121',
    code: '1121',
    name: 'Chi phí dịch vụ mua ngoài',
  });
});
