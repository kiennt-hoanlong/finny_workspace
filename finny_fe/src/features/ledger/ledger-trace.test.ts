import { EBooksVersion, EMisaEntryState } from '@finny/shared';

import { accountLedgerFixture, cashLedgerFixture } from '@/test-utils';

import { getLedgerEntryPath, getLedgerLinePath, getLedgerOpeningPath } from './ledger-trace';

import type { IAccountLedger, ILedgerLine } from '@finny/shared';

import type { ILedgerTraceContext } from './ledger-trace';

const DAYS = { from: '2027-01-01', to: '2027-01-31' };
const DECEMBER = { from: '2026-12-01', to: '2026-12-31' };
const GENERAL: ILedgerTraceContext = {
  kind: 'general',
  version: EBooksVersion.Original,
  accountId: 'acc-331',
  partnerId: null,
  partnerScope: 'kept',
  cashSourceId: null,
  days: DAYS,
};
const SUB: ILedgerTraceContext = { ...GENERAL, kind: 'sub', partnerId: 'pt-150' };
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

  it('stays on the cash source over the days before', () => {
    const source = { ...SUB, partnerId: null, cashSourceId: 'fs-vcb' };

    expect(getLedgerOpeningPath(source, DECEMBER)).toBe(
      '/ledger/sub-ledger?account=acc-331&cashSource=fs-vcb&from=2026-12-01&to=2026-12-31',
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
