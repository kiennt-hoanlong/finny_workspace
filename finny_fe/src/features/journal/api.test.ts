import {
  EApiErrorCode,
  EJournalEntryCopyKind,
  EJournalIssueCode,
  IDEMPOTENCY_KEY_HEADER,
  JOURNAL_ATTACHMENT_FILE_FIELD,
} from '@finny/shared';
import { delay, http, HttpResponse } from 'msw';

import { STORED_FILE_UPLOAD_TIMEOUT_MS } from '@/features/stored-file';
import { ApiContractError, ApiError, REQUEST_TIMEOUT_MS } from '@/lib';
import {
  accountingLookupsFixture,
  accountingOverviewFixture,
  bookFilterLookupsFixture,
  bookRateFixture,
  employeeLookupFixture,
  journalEntryCopyFixture,
  journalEntryDetailFixture,
  journalEntryFixture,
  journalEntryInputFixture,
  journalEntryPreviewFixture,
  journalIssueFixtures,
  nextDocumentNumberFixture,
  postedJournalEntryResultFixture,
  postingSuggestionsFixture,
  savedJournalEntryFixture,
  server,
  uploadedJournalFileFixture,
} from '@/test-utils';

import {
  createJournalEntry,
  deleteJournalEntry,
  downloadJournalAttachment,
  getAccountingLookups,
  getAccountingOverview,
  getBookFilterLookups,
  getBookRate,
  getJournalEntry,
  getJournalEntryCopy,
  getNextDocumentNumber,
  getPostingSuggestions,
  postJournalEntry,
  previewJournalEntry,
  searchLookupEmployees,
  updateJournalEntry,
  uploadJournalFile,
} from './api';
import { readJournalIssues, readLockedPeriod } from './issues';

const { id } = journalEntryFixture;

/** Every request to the entries, as the backend would receive it. */
const recordRequests = () => {
  const requests: { method: string; path: string; body: unknown; key: string | null }[] = [];
  server.use(
    http.all(/\/journal-entries/, async ({ request }) => {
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

describe('journal entry API', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('saves a new draft under its key, and changes, posts and deletes it by its version', async () => {
    const requests = recordRequests();
    const update = { ...journalEntryInputFixture, version: 1, post: true };

    const saved = await createJournalEntry({
      idempotencyKey: 'key-1',
      input: journalEntryInputFixture,
    });
    await updateJournalEntry({ id, input: update });
    const posted = await postJournalEntry({ id, version: 1 });
    await deleteJournalEntry({ id, version: 1 });

    expect(requests).toEqual([
      { method: 'POST', path: '/journal-entries', body: journalEntryInputFixture, key: 'key-1' },
      { method: 'PUT', path: `/journal-entries/${id}`, body: update, key: null },
      { method: 'POST', path: `/journal-entries/${id}/post`, body: { version: 1 }, key: null },
      { method: 'DELETE', path: `/journal-entries/${id}`, body: { version: 1 }, key: null },
    ]);
    expect(saved).toEqual(savedJournalEntryFixture);
    expect(posted).toEqual(postedJournalEntryResultFixture);
  });

  it('asks what the form needs while it is filled, leaving out what is not given', async () => {
    const requests = recordRequests();
    const copyKind = EJournalEntryCopyKind.Duplicate;

    const answers = [
      await previewJournalEntry(journalEntryInputFixture),
      await getJournalEntryCopy({ id, copyKind }),
      await getNextDocumentNumber({ documentTypeId: 'dt-pkt', documentDate: '2027-01-12' }),
      await getPostingSuggestions({ description: 'thuê văn phòng', partnerId: '' }),
      await getBookRate({ fundSourceId: 'fs-vcb', postingDate: '2027-01-12' }),
    ];

    expect(requests.map(({ method, path }) => `${method} ${path}`)).toEqual([
      'POST /journal-entries/validate',
      `GET /journal-entries/${id}/copy-template?copyKind=DUPLICATE`,
      'GET /journal-entries/next-document-number?documentTypeId=dt-pkt&documentDate=2027-01-12',
      'GET /journal-entries/posting-suggestions?description=thu%C3%AA+v%C4%83n+ph%C3%B2ng',
      'GET /journal-entries/book-rate?fundSourceId=fs-vcb&postingDate=2027-01-12',
    ]);
    expect(answers).toEqual([
      journalEntryPreviewFixture,
      journalEntryCopyFixture,
      nextDocumentNumberFixture,
      postingSuggestionsFixture,
      bookRateFixture,
    ]);
  });

  it('sends a file as a form, under the type the browser gives it', async () => {
    let type: string | null = null;
    let body = '';
    server.use(
      http.post('*/journal-entries/attachments/upload', async ({ request }) => {
        type = request.headers.get('content-type');
        body = await request.text();
        return HttpResponse.json(uploadedJournalFileFixture, { status: 201 });
      }),
    );

    const uploaded = await uploadJournalFile(new File(['%PDF'], 'hop-dong-thue.pdf'));

    expect(type).toMatch(/^multipart\/form-data; ?boundary=/);
    expect(body).toContain(`name="${JOURNAL_ATTACHMENT_FILE_FIELD}"`);
    expect(uploaded).toEqual(uploadedJournalFileFixture);
  });

  it('waits for a file as long as the other uploads do, past the wait of any other call', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    let requests = 0;
    server.use(
      http.post('*/journal-entries/attachments/upload', async () => {
        requests += 1;
        await delay('infinite');
        return HttpResponse.json(null);
      }),
    );
    let outcome: unknown = 'waiting';

    const upload = uploadJournalFile(new File(['%PDF'], 'hop-dong-thue.pdf')).catch(
      (error: unknown) => {
        outcome = error;
      },
    );
    await vi.waitFor(() => expect(requests).toBe(1));
    await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS * 2);
    expect(outcome).toBe('waiting');
    await vi.advanceTimersByTimeAsync(STORED_FILE_UPLOAD_TIMEOUT_MS);
    await upload;

    expect(outcome).toMatchObject({ name: 'TimeoutError' });
    expect(requests).toBe(1);
  });

  it('refuses an answer that is not what the contract says', async () => {
    server.use(
      http.post('*/journal-entries/:id/post', () =>
        HttpResponse.json({ entry: { ...journalEntryFixture, status: 'LOST' }, notices: [] }),
      ),
    );

    await expect(postJournalEntry({ id, version: 1 })).rejects.toBeInstanceOf(ApiContractError);
  });
});

describe('readJournalIssues', () => {
  const refusal = (code: EApiErrorCode, details: unknown): ApiError =>
    new ApiError(422, 'Refused', { code, details });

  it('reads everything wrong with the entry from the refusal, all at once', async () => {
    server.use(
      http.post('*/journal-entries/:id/post', () =>
        HttpResponse.json(
          { code: EApiErrorCode.JournalEntryPostBlocked, details: journalIssueFixtures },
          { status: 422 },
        ),
      ),
    );

    const error = await postJournalEntry({ id, version: 1 }).catch((reason: unknown) => reason);

    expect(readJournalIssues(error)).toEqual(journalIssueFixtures);
  });

  it('leaves out an entry it does not know, and keeps the others', () => {
    const details = [{ code: 'FROM_A_NEWER_BACKEND', severity: 'ERROR' }, ...journalIssueFixtures];

    const issues = readJournalIssues(refusal(EApiErrorCode.JournalEntryInvalid, details));

    expect(issues.map(({ code }) => code)).toEqual([
      EJournalIssueCode.PeriodNotOpen,
      EJournalIssueCode.LineFundSourceRequired,
    ]);
  });

  it.each([
    [
      'another refusal that lists its own things',
      refusal(EApiErrorCode.PayrollImportFileInvalid, journalIssueFixtures),
    ],
    ['a failure that is not a refusal', new TypeError('Failed to fetch')],
  ])('is empty for %s', (_case, error) => {
    expect(readJournalIssues(error)).toEqual([]);
  });
});

describe('readLockedPeriod', () => {
  it('reads the locked period a write was refused for', () => {
    const error = new ApiError(409, 'Refused', {
      code: EApiErrorCode.PeriodLocked,
      mentions: ['2026-09'],
    });

    expect(readLockedPeriod(error)).toBe('2026-09');
  });

  it.each([
    ['another refusal', new ApiError(409, 'Refused', { code: EApiErrorCode.JournalEntryStale })],
    [
      'a lock that names no period',
      new ApiError(409, 'Refused', { code: EApiErrorCode.PeriodLocked }),
    ],
    ['a failure that is not a refusal', new TypeError('Failed to fetch')],
  ])('is null for %s', (_case, error) => {
    expect(readLockedPeriod(error)).toBeNull();
  });
});

describe('reading one entry, and what the form chooses from', () => {
  it('reads the entry of a page, and the bytes of one of its files', async () => {
    const requests = recordRequests();

    const entry = await getJournalEntry(id);
    const file = await downloadJournalAttachment({ entryId: id, attachmentId: 'ja 1' });

    expect(entry).toEqual(journalEntryDetailFixture);
    expect(await file.text()).toBe('%PDF-1.7');
    expect(requests.map(({ method, path }) => `${method} ${path}`)).toEqual([
      'GET /journal-entries/je-1',
      'GET /journal-entries/je-1/attachments/ja%201/file',
    ]);
  });

  it('reads what a backend from before UC 4.17 sends, which knows no file of entries', async () => {
    server.use(
      http.get('*/journal-entries/:id', () =>
        HttpResponse.json({ ...journalEntryDetailFixture, entryImport: undefined }),
      ),
      http.get('*/accounting/overview', () =>
        HttpResponse.json({ ...accountingOverviewFixture, entryImportCount: undefined }),
      ),
    );

    expect((await getJournalEntry(id)).entryImport).toBeNull();
    expect((await getAccountingOverview()).entryImportCount).toBe(0);
  });

  it('refuses an entry that says something the page does not know how to offer', async () => {
    server.use(
      http.get('*/journal-entries/:id', () =>
        HttpResponse.json({ ...journalEntryDetailFixture, allowedActions: ['SHRED'] }),
      ),
    );

    await expect(getJournalEntry(id)).rejects.toBeInstanceOf(ApiContractError);
  });

  it('reads the catalogues, and the employees that match what is typed', async () => {
    const asked: string[] = [];
    server.use(
      http.get('*/accounting/lookups/employees', ({ request }) => {
        asked.push(new URL(request.url).search);
        return HttpResponse.json(employeeLookupFixture);
      }),
    );

    expect(await getAccountingLookups()).toEqual(accountingLookupsFixture);
    expect(await searchLookupEmployees({ q: 'an nhiên' })).toEqual(employeeLookupFixture);
    expect(asked).toEqual(['?q=an+nhi%C3%AAn']);
  });

  it('reads what the filters of the books offer, resigned employees too, or one by id', async () => {
    const asked: string[] = [];
    server.use(
      http.get('*/accounting/lookups/employees', ({ request }) => {
        asked.push(new URL(request.url).search);
        return HttpResponse.json(employeeLookupFixture);
      }),
    );

    expect(await getBookFilterLookups()).toEqual(bookFilterLookupsFixture);
    await searchLookupEmployees({ q: '', includesResigned: true });
    await searchLookupEmployees({ q: '', id: 'emp-31' });
    expect(asked).toEqual(['?includesResigned=true', '?id=emp-31']);
  });
});
