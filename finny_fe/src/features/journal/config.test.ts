import { EBooksVersion, ECashFlowClassification, EJournalEntryCopyKind } from '@finny/shared';

import {
  cashFlowPath,
  copyJournalEntryPath,
  entryImportCheckPath,
  entryImportPath,
  generalLedgerPath,
  isTraced,
  JOURNAL_DRAFTS_PATH,
  JOURNAL_ENTRY_AMEND_ROUTE,
  JOURNAL_ENTRY_REVERSE_ROUTE,
  journalEntryAmendPath,
  journalEntryEditPath,
  journalEntryPath,
  keepDraftList,
  keepMisaList,
  MISA_ENTRY_EDIT_ROUTE,
  MISA_ENTRY_ROUTE,
  MISA_JOURNAL_PATH,
  misaEntryEditPath,
  misaEntryPath,
  partyBalancesPath,
  payrollImportPath,
  readDraftList,
  readMisaList,
  reconciliationRunPath,
  subLedgerPath,
  TRACE_STATE,
} from './config';

describe('the paths of the "Kế toán" group', () => {
  it('opens an entry, and one of its lines', () => {
    expect(journalEntryPath('je-1')).toBe('/ledger/entries/je-1');
    expect(journalEntryPath('je-1', 'jl-2')).toBe('/ledger/entries/je-1?line=jl-2');
    expect(journalEntryEditPath('je 1')).toBe('/ledger/entries/je%201/edit');
  });

  it('amends a posted entry on a page of its own', () => {
    expect(JOURNAL_ENTRY_AMEND_ROUTE).toBe('/ledger/entries/:entryId/amend');
    expect(journalEntryAmendPath('je 5')).toBe('/ledger/entries/je%205/amend');
  });

  it('still knows the page "Ghi đảo" had, for the links kept from then', () => {
    expect(JOURNAL_ENTRY_REVERSE_ROUTE).toBe('/ledger/entries/:entryId/reverse');
  });

  it('opens an entry in the MISA version of the books, and its form', () => {
    expect(MISA_ENTRY_ROUTE).toBe('/ledger/entries/:entryId/misa');
    expect(MISA_ENTRY_EDIT_ROUTE).toBe('/ledger/entries/:entryId/misa/edit');
    expect(misaEntryPath('je 5')).toBe('/ledger/entries/je%205/misa');
    expect(misaEntryPath('je 5', 'ml-2')).toBe('/ledger/entries/je%205/misa?line=ml-2');
    expect(misaEntryEditPath('je 5')).toBe('/ledger/entries/je%205/misa/edit');
    expect(MISA_JOURNAL_PATH).toBe('/ledger/journal?version=MISA');
  });

  it('leads back to the list an entry of the MISA version was opened from', () => {
    const misaList = '/ledger/journal?version=MISA&page=2';
    expect(readMisaList({ misaList })).toBe(misaList);
    expect([null, 'misaList', {}, { misaList: 2 }].map(readMisaList)).toEqual(
      Array.from({ length: 4 }, () => MISA_JOURNAL_PATH),
    );
  });

  it('hands that list on, and nothing else of the state with it', () => {
    const misaList = '/ledger/journal?version=MISA&page=2';
    expect(keepMisaList({ misaList, trace: true })).toEqual({ misaList });
    expect([null, undefined, { trace: true }, { misaList: 2 }].map(keepMisaList)).toEqual(
      Array.from({ length: 4 }, () => null),
    );
  });

  it('opens the form filled from another entry', () => {
    expect(copyJournalEntryPath('je-1', EJournalEntryCopyKind.Redo)).toBe(
      '/ledger/entries/new?copyFrom=je-1&copyKind=REDO',
    );
  });

  it('writes only the filters that are given', () => {
    expect(generalLedgerPath({ account: 'acc-331' })).toBe(
      '/ledger/general-ledger?account=acc-331',
    );
    expect(
      subLedgerPath({ account: 'acc-331', partner: 'p-150', from: '2027-01-01', to: '2027-01-31' }),
    ).toBe('/ledger/sub-ledger?account=acc-331&partner=p-150&from=2027-01-01&to=2027-01-31');
    expect(partyBalancesPath({ account: 'acc-331', fromPeriod: 'ap-1', toPeriod: '' })).toBe(
      '/ledger/party-balances?account=acc-331&fromPeriod=ap-1',
    );
  });

  it('names the MISA version of a book, and never the original one it opens on', () => {
    const paths = [generalLedgerPath, subLedgerPath, partyBalancesPath];
    const books = ['general-ledger', 'sub-ledger', 'party-balances'];

    expect(
      paths.map((path) => path({ account: 'acc-331', version: EBooksVersion.Original })),
    ).toEqual(books.map((book) => `/ledger/${book}?account=acc-331`));
    expect(paths.map((path) => path({ account: 'acc-331', version: EBooksVersion.Misa }))).toEqual(
      books.map((book) => `/ledger/${book}?account=acc-331&version=MISA`),
    );
  });

  it('opens the cash lines of a period, of one indicator when given', () => {
    expect(cashFlowPath()).toBe('/ledger/cash-flow');
    expect(
      cashFlowPath({ period: 'ap-2027-01', indicator: ECashFlowClassification.Unclassified }),
    ).toBe('/ledger/cash-flow?period=ap-2027-01&indicator=UNCLASSIFIED');
    expect(cashFlowPath({ period: '', indicator: 'cfi-07' })).toBe(
      '/ledger/cash-flow?indicator=cfi-07',
    );
  });

  it('opens a reconciliation run, a payroll import and an import of entries', () => {
    expect(reconciliationRunPath('run-9')).toBe('/ledger/reconciliation?run=run-9');
    expect(payrollImportPath('pi-3')).toBe('/ledger/payroll-imports/pi-3');
    expect(entryImportPath('ei 3')).toBe('/ledger/entry-imports/ei%203');
    expect(entryImportCheckPath('check-1')).toBe('/ledger/entry-imports/checks/check-1');
  });
});

describe('the list of drafts a draft was opened from', () => {
  const LIST = `${JOURNAL_DRAFTS_PATH}?year=2027&q=thu%C3%AA`;

  it('is handed on, and nothing else of the state with it', () => {
    expect(keepDraftList({ draftList: LIST, trace: true })).toEqual({ draftList: LIST });
    expect(readDraftList({ draftList: LIST })).toBe(LIST);
  });

  it.each([null, undefined, 'draftList', { trace: true }, { draftList: 1 }])(
    'is the list as it first opens when the state %j names none',
    (state) => {
      expect(keepDraftList(state)).toBeNull();
      expect(readDraftList(state)).toBe(JOURNAL_DRAFTS_PATH);
    },
  );
});

describe('isTraced', () => {
  it('reads the state a trace leaves, and nothing else', () => {
    expect(isTraced(TRACE_STATE)).toBe(true);
    expect(isTraced({ trace: 'yes' })).toBe(false);
    expect(isTraced(null)).toBe(false);
    expect(isTraced(undefined)).toBe(false);
  });
});
