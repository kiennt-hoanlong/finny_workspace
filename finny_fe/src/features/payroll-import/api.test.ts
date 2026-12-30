import {
  EApiErrorCode,
  EPayrollFileIssueCode,
  EPayrollImportAccount,
  EPayrollImportSkipReason,
  EPayrollImportStatus,
  IDEMPOTENCY_KEY_HEADER,
  PAYROLL_IMPORT_ACCOUNTS,
  PAYROLL_IMPORT_FILE_FIELD,
  PAYROLL_IMPORT_MONTH_FIELD,
} from '@finny/shared';
import { http, HttpResponse } from 'msw';

import { ApiContractError, ApiError } from '@/lib';
import {
  cancelledPayrollImportFixture,
  maskedPayrollImportDetailFixture,
  maskedPayrollImportEntryPageFixture,
  payrollAccountIdFixtures,
  payrollFileIssueFixture,
  payrollImportDraftDetailFixture,
  payrollImportEntryPageFixture,
  payrollImportErrorRowsFixture,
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
  dismissPayrollImportMark,
  downloadPayrollImportFile,
  downloadPayrollImportTemplate,
  getPayrollImportById,
  getPayrollImportEntries,
  getPayrollImportErrorRows,
  getPayrollImports,
  postPayrollImport,
} from './api';
import {
  readCatchUpRange,
  readMonthTakenImportId,
  readPayrollAccountErrors,
  readPayrollFileIssue,
  readPayrollImportEntryIssues,
  readPayrollImportRemoval,
} from './issues';

import type { ICreatePayrollImportVariables } from './types';

const { id } = payrollImportDraftDetailFixture;
const postedId = payrollImportPostedDetailFixture.id;
const refusals = payrollImportRefusalFixtures;

const upload: ICreatePayrollImportVariables = {
  idempotencyKey: 'key-1',
  salaryMonth: '2026-09',
  file: new File(['PK'], 'bang-luong-09-2026.xlsx'),
  accounts: { ...payrollAccountIdFixtures, [EPayrollImportAccount.SocialInsurance]: 'acc-33831' },
};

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

  it('reads the rows left out of the file, and takes the mark off a draft', async () => {
    const requests = recordRequests();

    const errorRows = await getPayrollImportErrorRows(id);
    const dismissed = await dismissPayrollImportMark({ importId: id, entryId: 'je-1' });

    expect(requests).toEqual([
      { method: 'POST', path: `/payroll-imports/${id}/error-rows`, body: null },
      { method: 'POST', path: `/payroll-imports/${id}/entries/je-1/dismiss-mark`, body: null },
    ]);
    expect(errorRows).toEqual(payrollImportErrorRowsFixture);
    expect(dismissed).toEqual(payrollImportFixture);
  });

  it('sends the month, the eight accounts and the file as a form, under the key of the upload', async () => {
    const sent = { type: '', key: '', body: '' };
    server.use(
      http.post('*/payroll-imports', async ({ request }) => {
        sent.type = request.headers.get('content-type') ?? '';
        sent.key = request.headers.get(IDEMPOTENCY_KEY_HEADER) ?? '';
        sent.body = await request.text();
        return HttpResponse.json(payrollImportFixture, { status: 201 });
      }),
    );

    const created = await createPayrollImport(upload);

    expect(sent.type).toMatch(/^multipart\/form-data; ?boundary=/);
    expect(sent.key).toBe('key-1');
    expect(sent.body).toMatch(new RegExp(`name="${PAYROLL_IMPORT_MONTH_FIELD}"\\s+2026-09\\s`));
    PAYROLL_IMPORT_ACCOUNTS.forEach((box) => {
      expect(sent.body).toMatch(new RegExp(`name="${box}"\\s+${upload.accounts[box]}\\s`));
    });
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

    expect(detail).toMatchObject({
      totalAmount: null,
      columnTotals: null,
      entryTotals: null,
      payrollMasked: true,
    });
    expect(detail.skipped).toEqual(payrollImportDraftDetailFixture.skipped);
    expect(items).toHaveLength(16);
    expect(items[0]).toMatchObject({
      employee: null,
      description: 'Lương tháng 09/2026',
      amounts: null,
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

/** The web is deployed first at times: it then reads the backend of the release before. */
describe('payroll import API in front of the backend of the release before', () => {
  /** An answer without the fields that backend does not send. */
  const without = (answer: object, ...fields: string[]): Record<string, unknown> =>
    Object.fromEntries(Object.entries(answer).filter(([field]) => !fields.includes(field)));

  const answer = (path: string, body: Record<string, unknown>): void =>
    server.use(http.all(path, () => HttpResponse.json(body)));

  it('counts every employee as an entry, and as a draft until the import is posted', async () => {
    const [draft, posted] = payrollImportPageFixture.items;
    const items = [draft, posted].map((item) => without(item ?? {}, 'entryCount', 'draftCount'));
    answer('*/payroll-imports', { ...payrollImportPageFixture, items });

    const page = await getPayrollImports({});

    expect(page.items).toMatchObject([
      { status: EPayrollImportStatus.Draft, entryCount: 16, draftCount: 16 },
      { status: EPayrollImportStatus.Posted, entryCount: 18, draftCount: 0 },
    ]);
  });

  it('reads an import that has one reason a row, no mark and no total of its entries', async () => {
    const [skipped] = payrollImportDraftDetailFixture.skipped;
    const reason = EPayrollImportSkipReason.EmployeeNotFound;
    const newFields = ['entryCount', 'draftCount', 'entryTotals', 'marks'];
    answer('*/payroll-imports/:id', {
      ...without(payrollImportDraftDetailFixture, ...newFields),
      skipped: [{ ...without(skipped ?? {}, 'reasons'), reason }],
    });

    await expect(getPayrollImportById(id)).resolves.toEqual({
      ...payrollImportDraftDetailFixture,
      entryTotals: null,
      skipped: [{ ...skipped, reasons: [{ code: reason }] }],
    });
  });

  it('reads the entries without the row and the amounts of their employee', async () => {
    const { items, meta } = payrollImportEntryPageFixture;
    answer('*/payroll-imports/:id/entries', {
      items: items.map((item) => without(item, 'lineNo', 'amounts')),
      meta,
    });

    const page = await getPayrollImportEntries(id, {});

    expect(page.items).toEqual(items.map((item) => ({ ...item, lineNo: null, amounts: null })));
  });

  it('takes a posting and a cancellation for the whole import', async () => {
    const { payrollImport, entryNumbers } = postedPayrollImportFixture;
    answer('*/payroll-imports/:id/post', {
      payrollImport: without(payrollImport, 'entryCount', 'draftCount'),
      entryNumbers,
    });
    answer(
      '*/payroll-imports/:id/cancel',
      without(cancelledPayrollImportFixture, 'entryCount', 'draftCount', 'cancelledCount'),
    );

    const posted = await postPayrollImport({ id, version: 1 });
    const cancelled = await cancelPayrollImport({ id: postedId, version: 2, reason: 'Nhầm tệp' });

    expect(posted).toEqual({ ...postedPayrollImportFixture, documentNumbers: null });
    expect(cancelled).toEqual(cancelledPayrollImportFixture);
  });
});

describe('what a refusal of a payroll import says', () => {
  it('says what keeps the file from being read as the template', async () => {
    const { status, body } = refusals.fileInvalid;
    server.use(http.post('*/payroll-imports', () => HttpResponse.json(body, { status })));

    const error = await createPayrollImport(upload).catch((reason: unknown) => reason);

    expect(readPayrollFileIssue(error)).toEqual(payrollFileIssueFixture);
  });

  it('passes over an issue it does not know, and says nothing when it knows none', () => {
    const unknown = { code: 'FROM_A_NEWER_BACKEND', params: {} };
    const toRefusal = (details: unknown[]): ApiError =>
      toError({ status: 422, body: { code: EApiErrorCode.PayrollImportFileInvalid, details } });

    expect(readPayrollFileIssue(toRefusal([unknown, payrollFileIssueFixture]))).toEqual({
      code: EPayrollFileIssueCode.ColumnsMissing,
      params: { columns: ['Mã nhân viên', 'Thực lĩnh'] },
    });
    expect(readPayrollFileIssue(toRefusal([unknown]))).toBeNull();
  });

  it('gives the refused boxes in the order of the form, whatever the order they came in', () => {
    const { status, body } = refusals.accountsRefused;
    const error = toError({
      status,
      body: { ...body, fieldErrors: [...body.fieldErrors].reverse() },
    });

    expect(readPayrollAccountErrors(error)).toEqual(body.fieldErrors);
  });

  it('says whose deletion it was, and of which month', () => {
    const [salaryMonth, ...mentions] = refusals.removed.body.mentions;

    expect(readPayrollImportRemoval(toError(refusals.removed))).toEqual({ salaryMonth, mentions });
    const body = { code: EApiErrorCode.PayrollImportRemoved, mentions: [] };
    expect(readPayrollImportRemoval(toError({ status: 409, body }))).toBeNull();
  });

  it.each([
    ['posted', refusals.postBlocked, 'employeeCode'],
    ['cancelled', refusals.cancelBlocked, 'entryNumber'],
  ])('names each entry that keeps an import from being %s', (_case, refusal, name) => {
    const issues = readPayrollImportEntryIssues(toError(refusal));

    expect(issues).toEqual(refusal.body.details);
    expect(issues.every(({ entryId, params }) => entryId && params?.[name])).toBe(true);
  });

  it('says which import holds the month, and which range a month is out of', () => {
    expect(readMonthTakenImportId(toError(refusals.monthTaken))).toBe(postedId);
    expect(readCatchUpRange(toError(refusals.monthOutOfRange))).toEqual({
      from: '2025-07-01',
      to: '2026-12-31',
    });
  });

  it('gives no range for a company that has no month to catch up on', () => {
    const body = { code: EApiErrorCode.PayrollImportMonthOutOfRange, mentions: [] };

    expect(readCatchUpRange(toError({ status: 422, body }))).toBeNull();
  });

  it.each([
    ['another refusal', toError(refusals.stale)],
    ['a failure that is not a refusal', new TypeError('Failed to fetch')],
  ])('says nothing of %s', (_case, error) => {
    expect(readPayrollFileIssue(error)).toBeNull();
    expect(readPayrollAccountErrors(error)).toEqual([]);
    expect(readPayrollImportEntryIssues(error)).toEqual([]);
    expect(readPayrollImportRemoval(error)).toBeNull();
    expect(readMonthTakenImportId(error)).toBeNull();
    expect(readCatchUpRange(error)).toBeNull();
  });
});
