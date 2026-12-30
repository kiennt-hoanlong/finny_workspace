import {
  EApiErrorCode,
  EPartnerImportColumn,
  EPartnerImportRowAction,
  EPartnerImportRowResult,
  EPartnerImportSource,
  EPartnerImportStatus,
} from '@finny/shared';
import { http, HttpResponse } from 'msw';

import { ApiContractError, hasErrorCode } from '@/lib';
import {
  partnerImportAccountNotePageFixture,
  partnerImportAssignedCodePageFixture,
  partnerImportErrorRowFixture,
  partnerImportFixture,
  partnerImportPageFixture,
  partnerImportPendingRowFixture,
  partnerImportPendingRowPageFixture,
  partnerImportRowPageFixture,
  server,
} from '@/test-utils';

import {
  createPartnerImport,
  getPartnerImportAccountNotes,
  getPartnerImportAssignedCodes,
  getPartnerImportById,
  getPartnerImportErrorRows,
  getPartnerImportPendingRows,
  getPartnerImportRows,
  getPartnerImports,
  resolvePartnerImportRow,
} from './api';

import type { JsonBodyType } from 'msw';

/** Answers the next GET to `path` with `body`, and keeps the path and query it was sent with. */
const captureGet = (path: string, body: JsonBodyType): (() => { path: string; query: object }) => {
  let url = new URL('http://localhost');
  server.use(
    http.get(path, ({ request }) => {
      url = new URL(request.url);
      return HttpResponse.json(body);
    }),
  );
  return () => ({ path: url.pathname, query: Object.fromEntries(url.searchParams) });
};

describe('partner import API', () => {
  it('sends the rows of a file and answers with the import, still waiting', async () => {
    let sent: unknown;
    server.use(
      http.post('*/partner-imports', async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json(
          { ...partnerImportFixture, status: EPartnerImportStatus.Pending },
          { status: 201 },
        );
      }),
    );
    const input = {
      fileName: 'DanhBaDoiTac-MISA.xlsx',
      rows: [{ rowNumber: 1, cells: { [EPartnerImportColumn.Name]: 'Công ty CP In Hoa Sen' } }],
    };

    const created = await createPartnerImport(input);

    expect(sent).toEqual(input);
    expect(created.status).toBe(EPartnerImportStatus.Pending);
  });

  it('lists the imports by source and pending rows, and reads one at its own path', async () => {
    const listed = captureGet('*/partner-imports', partnerImportPageFixture);
    const read = captureGet('*/partner-imports/:id', partnerImportFixture);

    const page = await getPartnerImports({
      source: EPartnerImportSource.Excel,
      page: 2,
      hasPending: true,
    });
    const one = await getPartnerImportById(partnerImportFixture.id);

    expect(page.items).toEqual([partnerImportFixture]);
    expect(listed().query).toEqual({
      source: EPartnerImportSource.Excel,
      page: '2',
      hasPending: 'true',
    });
    expect(one).toEqual(partnerImportFixture);
    expect(read().path).toMatch(/\/partner-imports\/pi-1$/);
  });

  it('asks for one result only when the filter names one', async () => {
    const rows = captureGet('*/partner-imports/:id/rows', partnerImportRowPageFixture);

    await getPartnerImportRows(partnerImportFixture.id, {});
    const all = rows().query;
    const page = await getPartnerImportRows(partnerImportFixture.id, {
      result: EPartnerImportRowResult.Error,
    });

    expect(all).toEqual({});
    expect(rows().query).toEqual({ result: EPartnerImportRowResult.Error });
    expect(page.items.map(({ rowNumber }) => rowNumber)).toEqual([3, 4, 5]);
  });

  it('reads the rows given a code, and the rows of the error file', async () => {
    const assigned = await getPartnerImportAssignedCodes(partnerImportFixture.id, { page: 1 });
    const errors = await getPartnerImportErrorRows(partnerImportFixture.id);

    expect(assigned).toEqual(partnerImportAssignedCodePageFixture);
    expect(errors).toEqual([partnerImportErrorRowFixture]);
  });

  it('reads a page of the rows without their bank account, each with what was wrong (QT-28 d)', async () => {
    const asked = captureGet(
      '*/partner-imports/:id/account-notes',
      partnerImportAccountNotePageFixture,
    );

    const page = await getPartnerImportAccountNotes(partnerImportFixture.id, {
      page: 2,
      limit: 100,
    });

    expect(asked().path).toMatch(/\/partner-imports\/pi-1\/account-notes$/);
    expect(asked().query).toEqual({ page: '2', limit: '100' });
    expect(page).toEqual(partnerImportAccountNotePageFixture);
  });

  it('takes a row of a backend of the release before, which says nothing of the account', async () => {
    const { accountNote, ...before } = partnerImportErrorRowFixture;
    server.use(http.get('*/partner-imports/:id/error-rows', () => HttpResponse.json([before])));

    expect(accountNote).toBeNull();
    expect(await getPartnerImportErrorRows(partnerImportFixture.id)).toEqual([
      partnerImportErrorRowFixture,
    ]);
  });

  it('lists the rows waiting for a choice by import, and decides one at its own path', async () => {
    const pending = captureGet('*/partner-import-rows/pending', partnerImportPendingRowPageFixture);
    let sent: unknown;
    server.use(
      http.post('*/partner-import-rows/:id/resolve', async ({ params, request }) => {
        sent = [params.id, await request.json()];
        return HttpResponse.json({
          ...partnerImportPendingRowFixture,
          result: EPartnerImportRowResult.Skipped,
        });
      }),
    );
    const input = { action: EPartnerImportRowAction.Skip, reason: 'Đã có ở chi nhánh' } as const;

    const page = await getPartnerImportPendingRows({ importId: partnerImportFixture.id });
    const row = await resolvePartnerImportRow({ id: partnerImportPendingRowFixture.id, input });

    expect(pending().query).toEqual({ importId: partnerImportFixture.id });
    expect(page.items[0]?.import.fileName).toBe('DanhBaDoiTac-MISA.xlsx');
    expect(sent).toEqual([partnerImportPendingRowFixture.id, input]);
    expect(row.result).toBe(EPartnerImportRowResult.Skipped);
    // A backend of the release before does not say what the choice did beside the row.
    expect(row).toMatchObject({
      savedAlias: null,
      savedOldCode: null,
      createdMergeSuggestions: [],
    });
  });

  it('tells a row decided by someone else first by its code', async () => {
    server.use(
      http.post('*/partner-import-rows/:id/resolve', () =>
        HttpResponse.json({ code: EApiErrorCode.PartnerImportRowDecided }, { status: 409 }),
      ),
    );

    const error: unknown = await resolvePartnerImportRow({
      id: partnerImportPendingRowFixture.id,
      input: { action: EPartnerImportRowAction.CreateNew },
    }).catch((caught: unknown) => caught);

    expect(hasErrorCode(error, EApiErrorCode.PartnerImportRowDecided)).toBe(true);
  });

  it('refuses a row holding a column the template does not have', async () => {
    server.use(
      http.get('*/partner-imports/:id/error-rows', () =>
        HttpResponse.json([{ ...partnerImportErrorRowFixture, cells: { fax: '024 3888 0002' } }]),
      ),
    );

    await expect(getPartnerImportErrorRows(partnerImportFixture.id)).rejects.toBeInstanceOf(
      ApiContractError,
    );
  });
});
