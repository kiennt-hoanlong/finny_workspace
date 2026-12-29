import { EJournalEntryStatus } from '@finny/shared';

import {
  isGeneralJournalFiltered,
  toDraftEntriesPath,
  toGeneralJournalQuery,
  toJournalEntryListQuery,
} from './search-params';

import type { TGeneralJournalParams } from './search-params';

const opened: TGeneralJournalParams = { period: null, q: '', page: 1, missingAttachment: false };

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
});

describe('isGeneralJournalFiltered', () => {
  it('counts the search and the mark, and not the period', () => {
    expect([
      isGeneralJournalFiltered(opened),
      isGeneralJournalFiltered({ ...opened, period: 'ap-2026-12', page: 2 }),
      isGeneralJournalFiltered({ ...opened, q: '   ' }),
      isGeneralJournalFiltered({ ...opened, q: 'thuê' }),
      isGeneralJournalFiltered({ ...opened, missingAttachment: true }),
    ]).toEqual([false, false, false, true, true]);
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
