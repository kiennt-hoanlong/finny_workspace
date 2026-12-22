import {
  ECatalogStatus,
  ECatalogStatusFilter,
  EDefaultAccountScope,
  EEntryLineRole,
} from '@finny/shared';

import { makeDefaultAccount } from '@/test-utils';

import { getAccountChoices, getFiltersShowing } from './default-account-view';
import { DEFAULT_ACCOUNT_FILTER_ALL } from './search-params';

const { Shared, Company } = EDefaultAccountScope;
const ALL = DEFAULT_ACCOUNT_FILTER_ALL;

const account = (code: string, isOwn = false, status: ECatalogStatus = ECatalogStatus.Active) => ({
  id: `acc-${code}`,
  code,
  name: `Tài khoản ${code}`,
  isOwn,
  status,
});

describe('getAccountChoices (QT-04, QT-02 b)', () => {
  const accounts = [
    account('1121'),
    account('64279', true),
    account('1113', false, ECatalogStatus.Inactive),
  ];

  it('H13 lists only active shared accounts for a shared row', () => {
    expect(getAccountChoices(accounts, Shared, null).map(({ code }) => code)).toEqual(['1121']);
  });

  it('H14, E19 adds the working company own accounts for its own row', () => {
    expect(getAccountChoices(accounts, Company, null).map(({ code }) => code)).toEqual([
      '1121',
      '64279',
    ]);
  });

  it('R37 drops an own account the row kept once the row is shared', () => {
    const kept = { id: 'acc-64279', code: '64279', name: 'Tài khoản 64279' };
    expect(getAccountChoices(accounts, Shared, kept).map(({ code }) => code)).toEqual(['1121']);
  });

  it('keeps the stopped account the row has', () => {
    const kept = { id: 'acc-1113', code: '1113', name: 'Tài khoản 1113' };
    expect(getAccountChoices(accounts, Shared, kept).map(({ code }) => code)).toEqual([
      '1113',
      '1121',
    ]);
  });
});

describe('getFiltersShowing (QT-93 a)', () => {
  const params = {
    scope: ALL,
    voucherType: ALL,
    lineRole: ALL,
    status: ECatalogStatusFilter.Active,
  } as const;

  it('H16 moves the status filter to the status the row has now', () => {
    const row = makeDefaultAccount({ status: ECatalogStatus.Inactive });
    expect(getFiltersShowing(row, params)).toEqual({
      status: ECatalogStatus.Inactive,
      row: row.id,
    });
  });

  it('keeps "Tất cả" and filters the row still matches', () => {
    const row = makeDefaultAccount({ status: ECatalogStatus.Inactive });
    expect(
      getFiltersShowing(row, {
        ...params,
        status: ECatalogStatusFilter.All,
        scope: Shared,
        voucherType: 'vt-pc',
        lineRole: EEntryLineRole.Cash,
      }),
    ).toEqual({ row: row.id });
  });

  it('opens a filter the saved row no longer matches', () => {
    const row = makeDefaultAccount({
      company: { id: 'c-1', name: 'Hoàn Long' },
      voucherType: null,
    });
    expect(
      getFiltersShowing(row, {
        ...params,
        scope: Shared,
        voucherType: 'vt-pc',
        lineRole: EEntryLineRole.Payable,
      }),
    ).toEqual({ scope: ALL, voucherType: ALL, lineRole: ALL, row: row.id });
  });
});
