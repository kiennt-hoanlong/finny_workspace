import { EApiErrorCode, EJournalEntryStatus, IDEMPOTENCY_KEY_HEADER } from '@finny/shared';
import { http, HttpResponse } from 'msw';

import { ApiContractError, hasErrorCode } from '@/lib';
import {
  cancelledEntriesPrintFixture,
  generalJournalNoEntriesPageFixture,
  generalJournalNoMatchPageFixture,
  generalJournalPageFixture,
  generalJournalPrintFixture,
  journalEntryListPageFixture,
  journalHistoryFixture,
  ledgerIntegrityFixture,
  ledgerIntegrityIncidentFixture,
  MISA_EXPORT_FILE_TYPE,
  misaExportCheckAccountsFixture,
  misaExportCheckCatchUpFixture,
  misaExportCheckFixture,
  misaExportCheckNoEntriesFixture,
  misaExportCheckNothingNewFixture,
  misaExportFileFixture,
  misaExportFixture,
  misaExportPageFixture,
  misaNewPartnersFixture,
  server,
} from '@/test-utils';

import {
  checkMisaExport,
  createMisaExport,
  downloadMisaExportFile,
  getGeneralJournal,
  getJournalEntryHistory,
  getJournalEntryList,
  getLedgerIntegrity,
  getMisaExports,
  getMisaNewPartners,
  printCancelledEntries,
  printGeneralJournal,
} from './api';
import { generalJournalPageSchema, ledgerIntegritySchema, misaExportCheckSchema } from './schemas';

const input = { periodId: misaExportFixture.periodId, onlyNew: false };

/** Every request of this feature, as the backend would receive it. */
const recordRequests = () => {
  const requests: { method: string; path: string; body: unknown; key: string | null }[] = [];
  server.use(
    http.all(/\/(general-journal|journal-entries|misa-exports|ledger)/, async ({ request }) => {
      const url = new URL(request.url);
      const text = await request.clone().text();
      requests.push({
        method: request.method,
        path: `${url.pathname.replace('/api/backend', '')}${url.search}`,
        body: text ? (JSON.parse(text) as unknown) : null,
        key: request.headers.get(IDEMPOTENCY_KEY_HEADER),
      });
      // Falls through to the default handlers, which answer.
    }),
  );
  return requests;
};

describe('journal book API', () => {
  it('reads the journal with the filters that are set, the search text trimmed', async () => {
    const requests = recordRequests();

    const page = await getGeneralJournal({
      page: 2,
      periodId: 'ap-2027-01',
      q: '  thuê  ',
      status: EJournalEntryStatus.Posted,
      accountId: '',
      missingAttachment: true,
      needsMisaReexport: false,
    });
    await getGeneralJournal({});

    expect(requests.map(({ method, path }) => `${method} ${path}`)).toEqual([
      'GET /general-journal?page=2&periodId=ap-2027-01&status=POSTED&missingAttachment=true&q=thu%C3%AA',
      'GET /general-journal',
    ]);
    expect(page).toEqual(generalJournalPageFixture);
  });

  it('reads the entries that are off the books, and what happened to one entry', async () => {
    const requests = recordRequests();

    const answers = [
      await getJournalEntryList({ fiscalYear: 2027, status: EJournalEntryStatus.Cancelled }),
      await getJournalEntryList({ q: ' ' }),
      await getJournalEntryHistory('je-2'),
    ];

    expect(requests.map(({ method, path }) => `${method} ${path}`)).toEqual([
      'GET /journal-entries?fiscalYear=2027&status=CANCELLED',
      'GET /journal-entries',
      'GET /journal-entries/je-2/history',
    ]);
    expect(answers).toEqual([
      journalEntryListPageFixture,
      journalEntryListPageFixture,
      journalHistoryFixture,
    ]);
  });

  it('prints a book with the filters that are set, so that the audit log holds no other', async () => {
    const requests = recordRequests();

    const answers = [
      await printGeneralJournal({
        periodId: 'ap-2027-01',
        q: '  thuê  ',
        accountId: '',
        missingAttachment: true,
        needsMisaReexport: false,
      }),
      await printGeneralJournal({ q: ' ' }),
      await printCancelledEntries({ fiscalYear: 2027 }),
    ];

    expect(requests).toEqual([
      {
        method: 'POST',
        path: '/general-journal/prints',
        body: { periodId: 'ap-2027-01', missingAttachment: true, q: 'thuê' },
        key: null,
      },
      { method: 'POST', path: '/general-journal/prints', body: {}, key: null },
      {
        method: 'POST',
        path: '/journal-entries/cancelled-prints',
        body: { fiscalYear: 2027 },
        key: null,
      },
    ]);
    expect(answers).toEqual([
      generalJournalPrintFixture,
      generalJournalPrintFixture,
      cancelledEntriesPrintFixture,
    ]);
  });

  it('asks about new partners, checks an export, makes it under its key, and reads its file', async () => {
    const requests = recordRequests();

    const partners = await getMisaNewPartners(input.periodId);
    const check = await checkMisaExport(input);
    const made = await createMisaExport({ idempotencyKey: 'key-1', input });
    const exports = await getMisaExports({ periodId: input.periodId });
    const file = await downloadMisaExportFile(made.id);

    expect(requests).toEqual([
      {
        method: 'GET',
        path: '/misa-exports/new-partners?periodId=ap-2027-01',
        body: null,
        key: null,
      },
      { method: 'POST', path: '/misa-exports/check', body: input, key: null },
      { method: 'POST', path: '/misa-exports', body: input, key: 'key-1' },
      { method: 'GET', path: '/misa-exports?periodId=ap-2027-01', body: null, key: null },
      { method: 'GET', path: '/misa-exports/mx-1/file', body: null, key: null },
    ]);
    expect(partners).toEqual(misaNewPartnersFixture);
    expect(check).toEqual(misaExportCheckFixture);
    expect(made).toEqual(misaExportFixture);
    expect(exports).toEqual(misaExportPageFixture);
    expect(file.type).toBe(MISA_EXPORT_FILE_TYPE);
    expect(await file.text()).toBe(misaExportFileFixture);
  });

  it('says whether an incident is open on the books', async () => {
    const requests = recordRequests();

    const sound = await getLedgerIntegrity();
    server.use(
      http.get('*/ledger/integrity', () => HttpResponse.json(ledgerIntegrityIncidentFixture)),
    );
    const broken = await getLedgerIntegrity();

    expect(requests[0]).toMatchObject({ method: 'GET', path: '/ledger/integrity' });
    expect(sound).toEqual(ledgerIntegrityFixture);
    expect(broken.openIncidents.map(({ period }) => period.id)).toEqual(['ap-2027-10']);
  });

  it('passes on why an export is refused, as its code', async () => {
    server.use(
      http.post('*/misa-exports', () =>
        HttpResponse.json({ code: EApiErrorCode.MisaExportBlocked }, { status: 422 }),
      ),
    );

    const error = await createMisaExport({ idempotencyKey: 'key-1', input }).catch(
      (reason: unknown) => reason,
    );

    expect(hasErrorCode(error, EApiErrorCode.MisaExportBlocked)).toBe(true);
  });

  it.each([
    ['a journal that says nothing of its totals', '*/general-journal', journalEntryListPageFixture],
    ['an incident without its period', '*/ledger/integrity', { openIncidents: [{ id: 'inc-1' }] }],
  ])('refuses %s', async (_case, route, body) => {
    server.use(http.get(route, () => HttpResponse.json(body)));
    const read = route.endsWith('journal') ? getGeneralJournal({}) : getLedgerIntegrity();

    await expect(read).rejects.toBeInstanceOf(ApiContractError);
  });
});

describe('journal book fixtures', () => {
  it.each([
    ['no line matches', generalJournalPageSchema, generalJournalNoMatchPageFixture],
    ['the company has no entry', generalJournalPageSchema, generalJournalNoEntriesPageFixture],
    ['the period has no entry', misaExportCheckSchema, misaExportCheckNoEntriesFixture],
    ['nothing is new', misaExportCheckSchema, misaExportCheckNothingNewFixture],
    ['accounts are not ready', misaExportCheckSchema, misaExportCheckAccountsFixture],
    ['the period was entered late', misaExportCheckSchema, misaExportCheckCatchUpFixture],
    ['an incident is open', ledgerIntegritySchema, ledgerIntegrityIncidentFixture],
  ])('is what the contract says when %s', (_case, schema, fixture) => {
    expect(schema.parse(fixture)).toEqual(fixture);
  });

  it('balances the journal, on the page and in its totals', () => {
    const { items, meta } = generalJournalPageFixture;
    const sum = (side: 'debit' | 'credit') => items.reduce((total, line) => total + line[side], 0);

    expect([sum('debit'), sum('credit')]).toEqual([meta.totalDebit, meta.totalCredit]);
    expect(meta.totalDebit).toBe(meta.totalCredit);
    expect(items).toHaveLength(meta.total);
  });
});
