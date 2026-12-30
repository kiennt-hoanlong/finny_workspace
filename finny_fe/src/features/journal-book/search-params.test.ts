import {
  EBooksVersion,
  EJournalEntryKind,
  EJournalEntryStatus,
  EMisaEntryLabel,
  EMisaEntryState,
} from '@finny/shared';

import {
  countMoreFilters,
  getJournalDays,
  isDraftEntriesFiltered,
  isGeneralJournalFiltered,
  toDraftEntriesPath,
  toGeneralJournalPath,
  toGeneralJournalQuery,
  toJournalEntryListQuery,
} from './search-params';

import type { TGeneralJournalParams } from './search-params';

const opened: TGeneralJournalParams = {
  version: EBooksVersion.Original,
  period: null,
  from: null,
  to: null,
  q: '',
  page: 1,
  missingAttachment: false,
  status: null,
  kind: null,
  documentType: null,
  account: null,
  partner: null,
  employee: null,
  createdBy: null,
  misaState: null,
  misaLabel: null,
};

describe('toGeneralJournalQuery', () => {
  it('names no period when the address holds none: the journal is of the current one', () => {
    expect(toGeneralJournalQuery(opened)).toEqual({
      page: 1,
      periodId: undefined,
      q: '',
      missingAttachment: false,
    });
  });

  it('passes on the period, the search without the spaces around it, the mark and the page', () => {
    expect(
      toGeneralJournalQuery({
        ...opened,
        period: 'ap-2026-12',
        q: ' thuê ',
        page: 3,
        missingAttachment: true,
      }),
    ).toEqual({ page: 3, periodId: 'ap-2026-12', q: 'thuê', missingAttachment: true });
  });

  it('asks for the first page when the address holds a page before it', () => {
    expect(toGeneralJournalQuery({ ...opened, page: -2 }).page).toBe(1);
  });

  it('asks for the days in place of the period, and not for half of a range', () => {
    const days = { from: '2027-01-10', to: '2027-02-05' };

    expect(toGeneralJournalQuery({ ...opened, period: 'ap-2026-12', ...days })).toEqual({
      page: 1,
      ...days,
      q: '',
      missingAttachment: false,
    });
    expect(toGeneralJournalQuery({ ...opened, period: 'ap-2026-12', from: days.from })).toEqual({
      page: 1,
      periodId: 'ap-2026-12',
      q: '',
      missingAttachment: false,
    });
  });

  it('asks by each box of "Bộ lọc khác" under the name the server has for it (UC 4.7 bước 8)', () => {
    expect(
      toGeneralJournalQuery({
        ...opened,
        status: EJournalEntryStatus.Reversed,
        kind: EJournalEntryKind.Reversal,
        documentType: 'dt-pkt',
        account: 'acc-331',
        partner: 'pt-150',
        employee: 'emp-12',
        createdBy: 'u-kt',
      }),
    ).toEqual({
      page: 1,
      q: '',
      missingAttachment: false,
      status: 'REVERSED',
      kind: 'REVERSAL',
      documentTypeId: 'dt-pkt',
      accountId: 'acc-331',
      partnerId: 'pt-150',
      employeeId: 'emp-12',
      createdById: 'u-kt',
    });
  });

  it('asks for the MISA version, its state and its label (UC 4.18 bước 1)', () => {
    expect(
      toGeneralJournalQuery({
        ...opened,
        version: EBooksVersion.Misa,
        misaState: EMisaEntryState.Open,
        misaLabel: EMisaEntryLabel.OriginalChanged,
      }),
    ).toMatchObject({ version: 'MISA', misaState: 'OPEN', misaLabel: 'ORIGINAL_CHANGED' });
  });

  it('leaves out what only the MISA version has, though the address of the original names it', () => {
    expect(
      toGeneralJournalQuery({
        ...opened,
        misaState: EMisaEntryState.Open,
        misaLabel: EMisaEntryLabel.Edited,
      }),
    ).toEqual({ page: 1, periodId: undefined, q: '', missingAttachment: false });
  });
});

describe('toGeneralJournalPath', () => {
  it('is the address of the journal as it opens, and as it stands on screen', () => {
    expect(toGeneralJournalPath(opened)).toBe('/ledger/journal');
    expect(
      toGeneralJournalPath({
        ...opened,
        version: EBooksVersion.Misa,
        period: 'ap-2027-01',
        misaState: EMisaEntryState.Open,
        page: 2,
      }),
    ).toBe('/ledger/journal?version=MISA&period=ap-2027-01&page=2&misaState=OPEN');
  });
});

describe('getJournalDays', () => {
  it('has the two days of the address, in order, and nothing for one of them', () => {
    const days = { from: '2027-01-10', to: '2027-01-20' };

    expect(getJournalDays(days)).toEqual(days);
    expect(getJournalDays({ from: days.to, to: days.from })).toEqual(days);
    expect(getJournalDays({ from: days.from, to: null })).toBeNull();
    expect(getJournalDays(opened)).toBeNull();
  });
});

describe('countMoreFilters', () => {
  it('counts the boxes in use: the partner and the employee are one', () => {
    const { Posted } = EJournalEntryStatus;
    const boxes = { status: Posted, kind: EJournalEntryKind.Normal, account: 'acc-331' };

    expect([
      countMoreFilters({ ...opened, q: 'thuê', missingAttachment: true, period: 'ap-2026-12' }),
      countMoreFilters({ ...opened, ...boxes }),
      countMoreFilters({ ...opened, partner: 'pt-150', employee: 'emp-12' }),
      countMoreFilters({ ...opened, documentType: 'dt-pkt', createdBy: 'u-kt' }),
    ]).toEqual([0, 3, 1, 2]);
  });
});

describe('isGeneralJournalFiltered', () => {
  it('counts the search, the mark and the boxes, and not the days', () => {
    expect([
      isGeneralJournalFiltered(opened),
      isGeneralJournalFiltered({ ...opened, period: 'ap-2026-12', page: 2 }),
      isGeneralJournalFiltered({ ...opened, from: '2027-01-10', to: '2027-01-20' }),
      isGeneralJournalFiltered({ ...opened, q: '   ' }),
      isGeneralJournalFiltered({ ...opened, q: 'thuê' }),
      isGeneralJournalFiltered({ ...opened, missingAttachment: true }),
      isGeneralJournalFiltered({ ...opened, createdBy: 'u-kt' }),
    ]).toEqual([false, false, false, false, true, true, true]);
  });

  it('counts the state and the label in the MISA version alone, and not the version', () => {
    const misa = { ...opened, version: EBooksVersion.Misa };
    const marks = { misaState: EMisaEntryState.Closed, misaLabel: EMisaEntryLabel.Edited };
    expect([
      isGeneralJournalFiltered(misa),
      isGeneralJournalFiltered({ ...misa, misaState: marks.misaState }),
      isGeneralJournalFiltered({ ...misa, misaLabel: marks.misaLabel }),
      isGeneralJournalFiltered({ ...opened, ...marks }),
    ]).toEqual([false, true, true, false]);
  });
});

describe('toJournalEntryListQuery', () => {
  const tab = { year: 2026, q: '', page: 1, period: null, status: null };

  it('asks for the fiscal year given, the search without the spaces around it and the page', () => {
    expect(toJournalEntryListQuery({ ...tab, year: null, q: ' thuê ', page: 2 }, 2027)).toEqual({
      page: 2,
      fiscalYear: 2027,
      q: 'thuê',
    });
  });

  it('asks for the first page when the address holds a page before it', () => {
    expect(toJournalEntryListQuery({ ...tab, page: 0 }, 2026).page).toBe(1);
  });

  it('E35 asks for the one period the address names', () => {
    expect(toJournalEntryListQuery({ ...tab, period: 'ap-2026-12' }, 2026)).toEqual({
      page: 1,
      fiscalYear: 2026,
      periodId: 'ap-2026-12',
      q: '',
    });
  });

  it('E35 asks for the drafts only when the address says so', () => {
    expect(
      toJournalEntryListQuery(
        { ...tab, period: 'ap-2026-12', status: EJournalEntryStatus.Draft },
        2026,
      ),
    ).toEqual({
      page: 1,
      fiscalYear: 2026,
      periodId: 'ap-2026-12',
      status: EJournalEntryStatus.Draft,
      q: '',
    });
  });
});

describe('isDraftEntriesFiltered', () => {
  it('counts the search, the period and the status, and not the fiscal year', () => {
    const tab = { year: 2026, q: ' ', page: 2, period: null, status: null };
    expect([
      isDraftEntriesFiltered(tab),
      isDraftEntriesFiltered({ ...tab, q: 'thuê' }),
      isDraftEntriesFiltered({ ...tab, period: 'ap-2026-12' }),
      isDraftEntriesFiltered({ ...tab, status: EJournalEntryStatus.Cancelled }),
    ]).toEqual([false, true, true, true]);
  });
});

describe('toDraftEntriesPath', () => {
  const tab = { year: null, q: '', page: 1, period: null, status: null };

  it('is the bare tab while nothing is filtered', () => {
    expect(toDraftEntriesPath(tab)).toBe('/ledger/journal/drafts');
  });

  it('keeps every filter, from the first page on', () => {
    const path = toDraftEntriesPath({
      year: 2026,
      q: 'thuê',
      page: 3,
      period: 'ap-2026-12',
      status: EJournalEntryStatus.Draft,
    });

    const { pathname, searchParams } = new URL(path, 'http://finny.test');
    expect(pathname).toBe('/ledger/journal/drafts');
    expect(Object.fromEntries(searchParams)).toEqual({
      year: '2026',
      q: 'thuê',
      period: 'ap-2026-12',
      status: 'DRAFT',
    });
  });
});
