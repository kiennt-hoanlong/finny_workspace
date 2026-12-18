import {
  EApiErrorCode,
  EPayrollFileIssueCode,
  IDEMPOTENCY_KEY_HEADER,
  PAYROLL_IMPORT_FILE_FIELD,
  PAYROLL_IMPORT_MONTH_FIELD,
} from '@finny/shared';
import { http, HttpResponse } from 'msw';

import { ApiContractError, ApiError } from '@/lib';
import {
  cancelledPayrollImportFixture,
  maskedPayrollImportDetailFixture,
  maskedPayrollImportEntryPageFixture,
  payrollFileIssueFixtures,
  payrollFileTemplateIssueFixtures,
  payrollImportDraftDetailFixture,
  payrollImportEntryPageFixture,
  payrollImportFileFixture,
  payrollImportFixture,
  payrollImportPageFixture,
  payrollImportPostedDetailFixture,
  payrollImportRefusalFixtures,
  payrollImportTemplateFixture,
  postedPayrollImportFixture,
  server,
} from '@/test-utils';

import {
  cancelPayrollImport,
  createPayrollImport,
  deletePayrollImport,
  downloadPayrollImportFile,
  downloadPayrollImportTemplate,
  getPayrollImportById,
  getPayrollImportEntries,
  getPayrollImports,
  postPayrollImport,
} from './api';
import {
  readCatchUpRange,
  readLockedPeriod,
  readMonthTakenImportId,
  readPayrollFileIssues,
  readPayrollImportEntryIssues,
} from './issues';

const { id } = payrollImportDraftDetailFixture;
const postedId = payrollImportPostedDetailFixture.id;
const refusals = payrollImportRefusalFixtures;

/** Every request to the imports, as the backend would receive it. */
const recordRequests = () => {
  const requests: { method: string; path: string; body: unknown }[] = [];
  server.use(
    http.all(/\/payroll-imports/, async ({ request }) => {
      const url = new URL(request.url);
      const text = await request.clone().text();
      requests.push({
        method: request.method,
        path: `${url.pathname.replace('/api/backend', '')}${url.search}`,
        body: text ? (JSON.parse(text) as unknown) : null,
      });
      // Falls through to the default handlers, which answer.
    }),
  );
  return requests;
};

const toError = ({ status, body }: { status: number; body: unknown }): ApiError =>
  new ApiError(status, 'Refused', body);

describe('payroll import API', () => {
  it('reads the imports and the entries of one by page, keeping a page from the URL valid', async () => {
    const requests = recordRequests();

    const answers = [
      await getPayrollImports({}),
      await getPayrollImports({ page: 2 }),
      await getPayrollImportById(id),
      await getPayrollImportEntries(id, { page: 3 }),
      await getPayrollImportEntries(id, { page: -1.5 }),
    ];

    expect(requests.map(({ method, path }) => `${method} ${path}`)).toEqual([
      'GET /payroll-imports',
      'GET /payroll-imports?page=2',
      `GET /payroll-imports/${id}`,
      `GET /payroll-imports/${id}/entries?page=3`,
      `GET /payroll-imports/${id}/entries?page=1`,
    ]);
    expect(answers).toEqual([
      payrollImportPageFixture,
      payrollImportPageFixture,
      payrollImportDraftDetailFixture,
      payrollImportEntryPageFixture,
      payrollImportEntryPageFixture,
    ]);
  });

  it('posts, cancels and deletes an import by the version on screen', async () => {
    const requests = recordRequests();
    const reason = 'Nhập nhầm tệp của tháng 11';

    const posted = await postPayrollImport({ id, version: 1 });
    const cancelled = await cancelPayrollImport({ id: postedId, version: 2, reason });
    await deletePayrollImport({ id, version: 1 });

    expect(requests).toEqual([
      { method: 'POST', path: `/payroll-imports/${id}/post`, body: { version: 1 } },
      {
        method: 'POST',
        path: `/payroll-imports/${postedId}/cancel`,
        body: { version: 2, reason },
      },
      { method: 'DELETE', path: `/payroll-imports/${id}`, body: { version: 1 } },
    ]);
    expect(posted).toEqual(postedPayrollImportFixture);
    expect(cancelled).toEqual(cancelledPayrollImportFixture);
  });

  it('sends the month and the file as a form, under the key of the upload', async () => {
    const sent = { type: '', key: '', body: '' };
    server.use(
      http.post('*/payroll-imports', async ({ request }) => {
        sent.type = request.headers.get('content-type') ?? '';
        sent.key = request.headers.get(IDEMPOTENCY_KEY_HEADER) ?? '';
        sent.body = await request.text();
        return HttpResponse.json(payrollImportFixture, { status: 201 });
      }),
    );

    const created = await createPayrollImport({
      idempotencyKey: 'key-1',
      salaryMonth: '2026-09',
      file: new File(['PK'], 'bang-luong-09-2026.xlsx'),
    });

    expect(sent.type).toMatch(/^multipart\/form-data; ?boundary=/);
    expect(sent.key).toBe('key-1');
    expect(sent.body).toMatch(new RegExp(`name="${PAYROLL_IMPORT_MONTH_FIELD}"\\s+2026-09\\s`));
    expect(sent.body).toContain(`name="${PAYROLL_IMPORT_FILE_FIELD}"; filename=`);
    expect(created).toEqual(payrollImportFixture);
  });

  it('answers the template and the uploaded file with the bytes the backend serves', async () => {
    const requests = recordRequests();

    const template = await downloadPayrollImportTemplate();
    const file = await downloadPayrollImportFile(id);

    expect(requests.map(({ method, path }) => `${method} ${path}`)).toEqual([
      'GET /payroll-imports/template',
      `GET /payroll-imports/${id}/file`,
    ]);
    expect(await template.text()).toBe(payrollImportTemplateFixture);
    expect(await file.text()).toBe(payrollImportFileFixture);
  });

  it('reads an import whose pay is hidden: no amount, no name, and the flag that says so', async () => {
    server.use(
      http.get('*/payroll-imports/:id', () => HttpResponse.json(maskedPayrollImportDetailFixture)),
      http.get('*/payroll-imports/:id/entries', () =>
        HttpResponse.json(maskedPayrollImportEntryPageFixture),
      ),
    );

    const detail = await getPayrollImportById(id);
    const { items } = await getPayrollImportEntries(id, {});

    expect(detail).toMatchObject({ totalAmount: null, columnTotals: null, payrollMasked: true });
    expect(detail.skipped).toEqual(payrollImportDraftDetailFixture.skipped);
    expect(items).toHaveLength(16);
    expect(items[0]).toMatchObject({
      employee: null,
      description: null,
      totalAmount: null,
      payrollMasked: true,
    });
  });

  it.each([
    ['a status it does not know', { status: 'LOST' }],
    ['a month that is not a month', { salaryMonth: '09/2026' }],
    ['a column without its total', { columnTotals: { salary: 235_000_000 } }],
  ])('refuses an import with %s', async (_case, change) => {
    server.use(
      http.get('*/payroll-imports/:id', () =>
        HttpResponse.json({ ...payrollImportDraftDetailFixture, ...change }),
      ),
    );

    await expect(getPayrollImportById(id)).rejects.toBeInstanceOf(ApiContractError);
  });
});

describe('what a refusal of a payroll import says', () => {
  it('lists everything wrong with the file from the refusal, all at once', async () => {
    const { status, body } = refusals.fileInvalid;
    server.use(http.post('*/payroll-imports', () => HttpResponse.json(body, { status })));
    const upload = {
      idempotencyKey: 'key-1',
      salaryMonth: '2026-09',
      file: new File([], 'a.xlsx'),
    };

    const error = await createPayrollImport(upload).catch((reason: unknown) => reason);

    expect(readPayrollFileIssues(error)).toEqual(payrollFileIssueFixtures);
  });

  it('reads an issue of the whole file as one without a row', () => {
    const issues = readPayrollFileIssues(toError(refusals.templateMismatch));

    expect(issues).toEqual(payrollFileTemplateIssueFixtures);
    expect(issues[0]?.lineNo).toBeUndefined();
  });

  it('leaves out an issue it does not know, and keeps the others', () => {
    const details = [{ code: 'FROM_A_NEWER_BACKEND', lineNo: 1 }, ...payrollFileIssueFixtures];
    const error = toError({ status: 422, body: { ...refusals.fileInvalid.body, details } });

    const codes = readPayrollFileIssues(error).map(({ code }) => code);

    expect(codes).toHaveLength(payrollFileIssueFixtures.length);
    expect(codes).toContain(EPayrollFileIssueCode.NetPayMismatch);
  });

  it.each([
    ['posted', refusals.postBlocked, 'employeeCode'],
    ['cancelled', refusals.cancelBlocked, 'entryNumber'],
  ])('names each entry that keeps an import from being %s', (_case, refusal, name) => {
    const issues = readPayrollImportEntryIssues(toError(refusal));

    expect(issues).toEqual(refusal.body.details);
    expect(issues.every(({ entryId, params }) => entryId && params?.[name])).toBe(true);
  });

  it('says which import holds the month, which range a month is out of, which period is locked', () => {
    expect(readMonthTakenImportId(toError(refusals.monthTaken))).toBe(postedId);
    expect(readCatchUpRange(toError(refusals.monthOutOfRange))).toEqual({
      from: '2025-07-01',
      to: '2026-12-31',
    });
    expect(readLockedPeriod(toError(refusals.periodLocked))).toBe('2026-09');
  });

  it('gives no range for a company that has no month to catch up on', () => {
    const body = { code: EApiErrorCode.PayrollImportMonthOutOfRange, mentions: [] };

    expect(readCatchUpRange(toError({ status: 422, body }))).toBeNull();
  });

  it.each([
    ['another refusal', toError(refusals.stale)],
    ['a failure that is not a refusal', new TypeError('Failed to fetch')],
  ])('says nothing of %s', (_case, error) => {
    expect(readPayrollFileIssues(error)).toEqual([]);
    expect(readPayrollImportEntryIssues(error)).toEqual([]);
    expect(readMonthTakenImportId(error)).toBeNull();
    expect(readCatchUpRange(error)).toBeNull();
    expect(readLockedPeriod(error)).toBeNull();
  });
});
