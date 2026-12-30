import { EBooksVersion, EMisaEntryState } from '@finny/shared';

import { accountLedgerFixture, cashLedgerFixture } from '@/test-utils';

import {
  getLedgerEntryPath,
  getLedgerLinePath,
  getLedgerOpeningPath,
  getLedgerRowState,
  toAccountLedgerPath,
} from './ledger-trace';
import { NO_SUB_LEDGER_FILTERS } from './search-params';

import type { IAccountLedger, ILedgerLine } from '@finny/shared';

import type { ILedgerTraceContext } from './ledger-trace';

const DAYS = { from: '2027-01-01', to: '2027-01-31' };
const DECEMBER = { from: '2026-12-01', to: '2026-12-31' };
const GENERAL: ILedgerTraceContext = {
  kind: 'general',
  path: '/ledger/general-ledger?account=acc-331',
  version: EBooksVersion.Original,
  accountId: 'acc-331',
  filters: NO_SUB_LEDGER_FILTERS,
  partnerScope: 'kept',
  days: DAYS,
};
const SUB: ILedgerTraceContext = {
  ...GENERAL,
  kind: 'sub',
  filters: { ...NO_SUB_LEDGER_FILTERS, partner: 'pt-150' },
};
const MISA = { version: EBooksVersion.Misa };

const firstLine = ({ lines: [first] }: IAccountLedger): ILedgerLine => {
  if (!first) throw new Error('the fixture has no line');
  return first;
};

const rent = firstLine(accountLedgerFixture);
const stationery = firstLine(cashLedgerFixture);

describe('getLedgerLinePath', () => {
  it('opens the sub-ledger of the partner of a row of "Sổ cái", the row brought out', () => {
    expect(getLedgerLinePath(rent, GENERAL)).toBe(
      '/ledger/sub-ledger?account=acc-331&partner=pt-150&from=2027-01-01&to=2027-01-31&line=je-2027-00002-line-1',
    );
  });

  it('opens the entry of a row without a partner, and of every row of "Sổ chi tiết"', () => {
    expect(getLedgerLinePath(stationery, { ...GENERAL, accountId: 'acc-111' })).toBe(
      '/ledger/entries/je-2027-00005?line=je-2027-00005-line-1',
    );
    expect(getLedgerLinePath(rent, SUB)).toBe(
      '/ledger/entries/je-2027-00002?line=je-2027-00002-line-1',
    );
  });

  it('stays in the MISA version, down to the entry (UC 4.8 bước 1)', () => {
    const inMisa = { ...rent, id: 'ml-1', misa: { state: EMisaEntryState.Open, labels: [] } };

    expect(getLedgerLinePath(inMisa, { ...GENERAL, ...MISA })).toBe(
      '/ledger/sub-ledger?account=acc-331&partner=pt-150&from=2027-01-01&to=2027-01-31&line=ml-1&version=MISA',
    );
    expect(getLedgerLinePath(inMisa, { ...SUB, ...MISA })).toBe(
      '/ledger/entries/je-2027-00002/misa?line=ml-1',
    );
  });

  it('keeps to the version a row is of while the one just chosen loads', () => {
    expect(getLedgerLinePath(rent, { ...GENERAL, ...MISA })).toBe(
      '/ledger/sub-ledger?account=acc-331&partner=pt-150&from=2027-01-01&to=2027-01-31&line=je-2027-00002-line-1',
    );
  });
});

describe('getLedgerRowState', () => {
  it('names the ledger to come back to in the MISA version, which an entry may leave', () => {
    const inMisa = { ...rent, misa: { state: EMisaEntryState.Open, labels: [] } };

    expect(getLedgerRowState(rent, GENERAL)).toEqual({ trace: true });
    expect(getLedgerRowState(inMisa, GENERAL)).toEqual({ trace: true, misaList: GENERAL.path });
  });
});

describe('toAccountLedgerPath', () => {
  const PARAMS = {
    version: EBooksVersion.Misa,
    account: 'acc-331',
    from: '2027-01-01',
    to: '2027-01-31',
    q: 'thuê',
    ...NO_SUB_LEDGER_FILTERS,
    partner: 'pt-150',
    line: null,
    partnerCode: 'posted' as const,
    partnerScope: 'kept' as const,
  };

  it('writes the filters on screen, and leaves out what a ledger opens with', () => {
    expect(toAccountLedgerPath('sub', PARAMS)).toBe(
      '/ledger/sub-ledger?version=MISA&account=acc-331&from=2027-01-01&to=2027-01-31&q=thuê&partner=pt-150&partnerCode=posted',
    );
    expect(
      toAccountLedgerPath('general', {
        ...PARAMS,
        version: EBooksVersion.Original,
        q: '',
        partner: null,
        partnerCode: 'current',
      }),
    ).toBe('/ledger/general-ledger?account=acc-331&from=2027-01-01&to=2027-01-31');
  });

  it('writes what narrows "Sổ chi tiết", each by its own name', () => {
    const filters = {
      partner: null,
      employee: 'emp-12',
      department: 'd-ktoan',
      project: 'pj-ocean',
      expenseItem: 'ei-office',
      cashSource: 'fs-vcb',
    };
    const path = toAccountLedgerPath('sub', { ...PARAMS, ...filters });

    expect(path).toContain(
      '&employee=emp-12&department=d-ktoan&project=pj-ocean&expenseItem=ei-office&cashSource=fs-vcb&',
    );
  });
});

describe('getLedgerEntryPath', () => {
  it('opens the entry in the version its row is of', () => {
    const inMisa = { ...rent, misa: { state: EMisaEntryState.Closed, labels: [] } };

    expect(getLedgerEntryPath(rent)).toBe(
      '/ledger/entries/je-2027-00002?line=je-2027-00002-line-1',
    );
    expect(getLedgerEntryPath(inMisa)).toBe(
      '/ledger/entries/je-2027-00002/misa?line=je-2027-00002-line-1',
    );
  });
});

describe('getLedgerOpeningPath', () => {
  it('opens the same ledger over the days before', () => {
    expect(getLedgerOpeningPath(GENERAL, DECEMBER)).toBe(
      '/ledger/general-ledger?account=acc-331&from=2026-12-01&to=2026-12-31',
    );
    expect(getLedgerOpeningPath(SUB, DECEMBER)).toBe(
      '/ledger/sub-ledger?account=acc-331&partner=pt-150&from=2026-12-01&to=2026-12-31',
    );
  });

  it.each([
    ['cashSource', 'fs-vcb'],
    ['employee', 'emp-12'],
  ])('stays on the %s over the days before', (filter, id) => {
    const narrowed = { ...SUB, filters: { ...NO_SUB_LEDGER_FILTERS, [filter]: id } };

    expect(getLedgerOpeningPath(narrowed, DECEMBER)).toBe(
      `/ledger/sub-ledger?account=acc-331&${filter}=${id}&from=2026-12-01&to=2026-12-31`,
    );
  });

  it('stays in the MISA version over the days before', () => {
    expect(getLedgerOpeningPath({ ...GENERAL, ...MISA }, DECEMBER)).toBe(
      '/ledger/general-ledger?account=acc-331&from=2026-12-01&to=2026-12-31&version=MISA',
    );
    expect(getLedgerOpeningPath({ ...SUB, ...MISA, partnerScope: 'original' }, DECEMBER)).toBe(
      '/ledger/sub-ledger?account=acc-331&partner=pt-150&from=2026-12-01&to=2026-12-31&version=MISA&partnerScope=original',
    );
  });

  it('stays "Theo mã gốc" over the days before', () => {
    expect(getLedgerOpeningPath({ ...SUB, partnerScope: 'original' }, DECEMBER)).toBe(
      '/ledger/sub-ledger?account=acc-331&partner=pt-150&from=2026-12-01&to=2026-12-31&partnerScope=original',
    );
  });
});
