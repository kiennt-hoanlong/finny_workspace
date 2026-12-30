import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EPartnerDuplicateSignal,
  EPartnerImportRowAction,
  EPartnerImportRowReason,
  EPartnerImportRowResult,
  EPartnerImportSource,
  EPartnerImportStatus,
  EPartnerStatus,
  EPermissionAction,
} from '@finny/shared';
import { focusManager, onlineManager } from '@tanstack/react-query';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';
import writeXlsxFile from 'write-excel-file/browser';

import { authKeys, useSessionQuery, useSwitchCompanyMutation } from '@/features/auth';
import { PARTNER_IMPORT_POLL_MS } from '@/features/partner';
import {
  findToast,
  hoanLongFixture,
  mindraFixture,
  partnerImportAccountNotePageFixture,
  partnerImportAccountNoteRowFixture,
  partnerImportAssignedCodePageFixture,
  partnerImportAssignedRowFixture,
  partnerImportFailedFixture,
  partnerImportFixture,
  partnerImportHeader,
  partnerImportPendingRowFixture,
  partnerImportPendingRowPageFixture,
  partnerImportRowPageFixture,
  refuseLate,
  renderWithProviders,
  server,
  sessionUserFixture,
  stubModalDialogs,
  stubViewportWidth,
} from '@/test-utils';

import { ImportPartnersPage } from './import-partners-page';

import type {
  IPartnerDuplicateCandidate,
  IPartnerDuplicateSuggestion,
  IPartnerImport,
  IPartnerImportPendingRow,
  IPartnerImportRow,
  IResolvedPartnerImportRow,
  TResolvePartnerImportRowInput,
} from '@finny/shared';
import type { QueryClient } from '@tanstack/react-query';
import type { ReactElement } from 'react';

const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/**
 * As in the app, where `RequireAuth` waits for the session: the page knows who is signed in
 * before it decides whether it is theirs.
 */
const AfterSession = ({ children }: { children: ReactElement }) =>
  useSessionQuery().isPending ? null : children;

const renderPage = (searchParams = '', locale: 'en' | 'vi' = 'en') =>
  renderWithProviders(
    <Routes>
      <Route element={<p>home</p>} path="/" />
      <Route
        path="catalogs/partners/import"
        element={
          <main>
            <AfterSession>
              <ImportPartnersPage />
            </AfterSession>
          </main>
        }
      />
    </Routes>,
    // The query reaches the router as well as nuqs, as in the app, where a page reads its address.
    { route: `/catalogs/partners/import${searchParams}`, searchParams, hasUrlMemory: true, locale },
  );

/** The page once the session is read and the page shown. */
const renderPageSignedIn = async (searchParams = '', locale: 'en' | 'vi' = 'en') => {
  const view = renderPage(searchParams, locale);
  await waitFor(() =>
    expect(view.queryClient.getQueryState(authKeys.session)?.status).toBe('success'),
  );
  return view;
};

/** The MSW session user holds no permission; a test that needs one signs in again with it. */
const beSignedIn = (permissions: string[]): void => {
  server.use(
    http.get('*/api/backend/auth/me', () =>
      HttpResponse.json({ ...sessionUserFixture, permissions }),
    ),
  );
};

/** Signs in with View on FIN-03 and `actions`. */
const beSignedInWith = (...actions: EPermissionAction[]): void => {
  beSignedIn(
    [EPermissionAction.View, ...actions].map((action) =>
      composePermissionCode(EAuditModule.Fin03, action),
    ),
  );
};

/** The screen checks the page sends, each refused as the server refuses a user without the cell. */
const recordScreenChecks = (): unknown[] => {
  const checks: unknown[] = [];
  server.use(
    http.post('*/api/backend/access/screen-checks', async ({ request }) => {
      checks.push(await request.json());
      return HttpResponse.json({ code: EApiErrorCode.PermissionDenied }, { status: 403 });
    }),
  );
  return checks;
};

const answerImports = (items: IPartnerImport[]): void => {
  server.use(
    http.get('*/partner-imports', () =>
      HttpResponse.json({
        items,
        meta: { page: 1, limit: 20, total: items.length, totalPages: 1 },
      }),
    ),
    http.get('*/partner-imports/:id', ({ params }) =>
      HttpResponse.json(items.find(({ id }) => id === params.id)),
    ),
  );
};

const selectOption = async (filterName: string, optionName: string): Promise<void> => {
  await userEvent.click(await screen.findByRole('combobox', { name: filterName }));
  await userEvent.click(screen.getByRole('option', { name: optionName }));
};

/** Row 5 of the example, its suggestion changed by `partner`. */
const pendingRowWith = (partner: Partial<IPartnerDuplicateCandidate>): IPartnerImportPendingRow => {
  const [row] = partnerImportPendingRowPageFixture.items;
  const [suggestion] = partnerImportPendingRowFixture.suggestions;
  if (!row || !suggestion) throw new Error('The fixtures hold a pending row and its suggestion');
  return {
    ...row,
    suggestions: [{ ...suggestion, partner: { ...suggestion.partner, ...partner } }],
  };
};

const answerPendingRows = (rows: IPartnerImportPendingRow[]): void => {
  server.use(
    http.get('*/partner-import-rows/pending', () =>
      HttpResponse.json({
        items: rows,
        meta: { page: 1, limit: 10, total: rows.length, totalPages: 1 },
      }),
    ),
  );
};

/** What a choice did beside the row: the name and the code a partner used keeps of it, or the
 * merge suggestions left for an accountant. */
type TDone = Omit<IResolvedPartnerImportRow, keyof IPartnerImportRow>;

const NOTHING_MORE: TDone = { savedAlias: null, savedOldCode: null, createdMergeSuggestions: [] };

/** What the API makes of the row for each choice (UC 4.6 step 6). */
const decideAs = (
  choice: TResolvePartnerImportRowInput,
  code: string,
  done: Partial<TDone>,
): Pick<IResolvedPartnerImportRow, 'partner' | 'reason' | 'result' | keyof TDone> => {
  const partner = { id: 'pt-x', code, name: 'Cty Minh An' };
  if (choice.action === EPartnerImportRowAction.CreateNew) {
    const { createdMergeSuggestions = [] } = done;
    return {
      result: EPartnerImportRowResult.Imported,
      reason: null,
      partner,
      ...NOTHING_MORE,
      createdMergeSuggestions,
    };
  }
  if (choice.action === EPartnerImportRowAction.UseExisting) {
    const reason = { code: EPartnerImportRowReason.UsedExisting, column: null, value: code };
    return {
      result: EPartnerImportRowResult.Skipped,
      reason,
      partner,
      ...NOTHING_MORE,
      ...done,
      createdMergeSuggestions: [],
    };
  }
  const reason = {
    code: EPartnerImportRowReason.SkippedByUser,
    column: null,
    value: choice.reason,
  };
  return { result: EPartnerImportRowResult.Skipped, reason, partner: null, ...NOTHING_MORE };
};

/**
 * Records the body of every choice sent, and answers with the row decided as the API does: the
 * partner `partnerCode` made or used, or the row skipped. A partner used keeps the name of the row
 * and its code, and one made leaves no merge suggestion, unless `done` says otherwise.
 */
const recordChoices = (
  partnerCode = 'DT00131',
  done: Partial<TDone> = { savedAlias: 'Cty Minh An', savedOldCode: 'DT00131' },
): unknown[] => {
  const bodies: unknown[] = [];
  server.use(
    http.post('*/partner-import-rows/:id/resolve', async ({ request }) => {
      const body = (await request.json()) as TResolvePartnerImportRowInput;
      bodies.push(body);
      answerPendingRows([]);
      return HttpResponse.json({
        ...partnerImportPendingRowFixture,
        ...decideAs(body, partnerCode, done),
      });
    }),
  );
  return bodies;
};

/** A new import the API has taken: its rows wait for their turn, the counts still 0. */
const runningImport = (id: string, fileName: string): IPartnerImport => ({
  ...partnerImportFixture,
  id,
  fileName,
  status: EPartnerImportStatus.Pending,
  importedCount: 0,
  errorCount: 0,
  skippedCount: 0,
  pendingCount: 0,
});

/** A file of the template holding one partner. */
const templateFile = async (name: string): Promise<File> => {
  const blob = await writeXlsxFile([
    partnerImportHeader('Tên đối tác *', 'Loại đối tác *'),
    ['An Phát', 'Tổ chức'],
  ]).toBlob();
  return new File([blob], name, { type: XLSX_TYPE });
};

/** Chooses a file of the template holding one partner. */
const chooseFile = async (name: string): Promise<void> => {
  await userEvent.upload(
    screen.getByLabelText('Excel file made from the template'),
    await templateFile(name),
  );
};

const uploadFile = async (name: string): Promise<void> => {
  await chooseFile(name);
  await userEvent.click(screen.getByRole('button', { name: 'Upload' }));
};

/** The page a list was asked for. */
const pageAsked = (request: Request): number =>
  Number(new URL(request.url).searchParams.get('page'));

/**
 * Two pages of a list of rows, whichever import is asked for: `row` as row 100 on the first, as row
 * 200 on the second. Keeps each import and page asked for.
 */
const answerTwoPagesOf = (
  list: 'assigned-codes' | 'account-notes',
  row: IPartnerImportRow,
): string[] => {
  const asked: string[] = [];
  server.use(
    http.get(`*/partner-imports/:id/${list}`, ({ params, request }) => {
      const page = pageAsked(request);
      asked.push(`${String(params.id)} page ${page}`);
      return HttpResponse.json({
        items: [{ ...row, id: `pir-${page}`, rowNumber: page * 100 }],
        meta: { page, limit: 100, total: 101, totalPages: 2 },
      });
    }),
  );
  return asked;
};

/** Two pages of the rows left without their bank account. */
const answerAccountNotePages = (): string[] =>
  answerTwoPagesOf('account-notes', partnerImportAccountNoteRowFixture);

/** Row 5 of the example as its card names it, and an outcome that added no partner. */
const ROW_5 = 'Row 5, import DanhBaDoiTac-MISA.xlsx (Excel, 05/01/2027 09:00)';

/** What is said once row 5 added a partner (FIN-03 mục 6). */
const ADDED_FROM_ROW_5 = 'Partner DT00131 added from row 5 of the import DanhBaDoiTac-MISA.xlsx';

const findCard = async () => screen.findByRole('region', { name: ROW_5 });

/** Row 5 checked again as a partner was to be added from it: its group was stopped meanwhile. */
const ENDED_IN_ERROR = {
  result: EPartnerImportRowResult.Error,
  reason: { code: EPartnerImportRowReason.GroupInactive, column: null, value: 'NCC-HN' },
  partner: null,
  suggestions: [],
};
const ROW_5_ENDED_IN_ERROR = `${ROW_5} added no partner and moved to Error. Reason: Partner group NCC-HN is inactive. Use another group or make it active again before importing`;

/** MSG-CHUNG-33, with the code to look the failure up by. */
const composeUnexpected = (requestId: string): string =>
  `The system ran into an error, reference code ${requestId}. ` +
  'Please try again or send this code to an administrator';

/** No row waits for a choice. */
const NO_PENDING_ROWS = { items: [], meta: { page: 1, limit: 10, total: 0, totalPages: 1 } };

/** A partner suggested for row 5 of the example: its first suggestion, DT00125, changed. */
const suggestionWith = (
  partner: Partial<IPartnerDuplicateCandidate>,
  matchedMerged: IPartnerDuplicateSuggestion['matchedMerged'] = null,
): IPartnerDuplicateSuggestion => {
  const [first] = partnerImportPendingRowFixture.suggestions;
  if (!first) throw new Error('The fixtures hold the suggestion of row 5');
  return { ...first, partner: { ...first.partner, ...partner }, matchedMerged };
};

/** Row 5 of the example with these partners suggested. */
const answerRow5Suggesting = (...suggestions: IPartnerDuplicateSuggestion[]): void => {
  const [row] = partnerImportPendingRowPageFixture.items;
  if (!row) throw new Error('The fixtures hold row 5');
  answerPendingRows([{ ...row, suggestions }]);
};

const MINH_AN_PHAT = { id: 'pt-140', code: 'DT00140', name: 'Minh An Phát' };

/** Row 5 of the example with a second partner suggested, DT00140 "Minh An Phát". */
const answerSecondSuggestion = (): void => {
  answerRow5Suggesting(suggestionWith({}), suggestionWith(MINH_AN_PHAT));
};

/**
 * The file of the worked example (P0-T13-S1): row 1 has no code, row 2 is DT00127, row 3 has no
 * name, row 4 has the code of DT00125, row 5 has the tax code of DT00125.
 */
const exampleFile = async (): Promise<File> => {
  const blob = await writeXlsxFile([
    [
      'Mã đối tác',
      'Tên đối tác *',
      'Loại đối tác *',
      'Mã số thuế',
      'Là khách hàng',
      'Là nhà cung cấp',
    ],
    [null, 'Công ty CP In Hoa Sen', 'Tổ chức', '0108765432', 'Có', null],
    ['DT00127', 'Nguyễn Văn Bình', 'Cá nhân', null, 'Có', null],
    ['DT00128', null, 'Tổ chức', null, null, 'Có'],
    ['DT00125', 'Minh An', 'Tổ chức', null, null, 'Có'],
    ['DT00131', 'Cty Minh An', 'Tổ chức', '0101234567', null, 'Có'],
  ]).toBlob();
  return new File([blob], 'DanhBaDoiTac-MISA.xlsx', { type: XLSX_TYPE });
};

/** The tiles of the import shown, each label with its number. */
const readTiles = (name: string) => {
  const summary = within(screen.getByRole('region', { name }));
  const numbers = summary.getAllByRole('definition');
  return summary
    .getAllByRole('term')
    .map((label, index) => [label.textContent, numbers[index]?.textContent]);
};

/** The rows the import shown did not write, each as the cells of its line in the table. */
const readRowTable = (): string[][] => {
  const region = screen.getByRole('region', {
    name: 'Rows with errors, skipped or awaiting choice',
  });
  const [, ...rows] = within(within(region).getByRole('table')).getAllByRole('row');
  return rows.map((row) =>
    within(row)
      .getAllByRole('cell')
      .map(({ textContent }) => textContent),
  );
};

/**
 * Once the page has read all it asked for, `moveOn` changes what the API answers, then the timer
 * of a running import fires: what the page shows next comes from that read.
 */
const pollAfter = async (queryClient: QueryClient, moveOn: () => void): Promise<void> => {
  await waitFor(() => expect(queryClient.isFetching()).toBe(0));
  moveOn();
  act(() => {
    vi.advanceTimersByTime(PARTNER_IMPORT_POLL_MS);
  });
};

beforeAll(() => {
  stubModalDialogs();
});

// The page is for whoever may create partners (UC 4.6); a test that needs more or less says so.
beforeEach(() => {
  beSignedInWith(EPermissionAction.Create);
});

describe('ImportPartnersPage, tab "Lượt nhập"', () => {
  it('shows the title, the template button, and the newest import with the codes it gave and its rows not written', async () => {
    await renderPageSignedIn();

    expect(screen.getByRole('heading', { level: 1, name: 'Import from Excel' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Download template' })).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { name: 'Import DanhBaDoiTac-MISA.xlsx' }),
    ).toBeVisible();
    expect(await screen.findByText('Row 1: Công ty CP In Hoa Sen, new code DT00126')).toBeVisible();
    const rows = within(
      screen.getByRole('region', { name: 'Rows with errors, skipped or awaiting choice' }),
    );
    expect(rows.getAllByRole('row')).toHaveLength(4);
  });

  it('US-03 H22 shows no filter and no list for an import that wrote every row (Figma 3466:563650)', async () => {
    const whole: IPartnerImport = {
      ...partnerImportFixture,
      importedCount: 5,
      errorCount: 0,
      skippedCount: 0,
      pendingCount: 0,
    };
    let rowReads = 0;
    server.use(
      http.get('*/partner-imports', () =>
        HttpResponse.json({
          items: [whole],
          meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
        }),
      ),
      http.get('*/partner-imports/:id', () => HttpResponse.json(whole)),
      http.get('*/partner-imports/:id/rows', () => {
        rowReads += 1;
        return undefined;
      }),
    );
    renderPage('?result=ERROR');

    expect(await screen.findByText('Row 1: Công ty CP In Hoa Sen, new code DT00126')).toBeVisible();
    expect(readTiles('Import DanhBaDoiTac-MISA.xlsx')).toContainEqual(['Errors', '0']);
    expect(screen.queryByRole('combobox', { name: /^Result/ })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('region', { name: 'Rows with errors, skipped or awaiting choice' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText('No rows to review')).not.toBeInTheDocument();
    expect(rowReads).toBe(0);
  });

  it('asks for the rows of one result only when the filter names one', async () => {
    const results: (string | null)[] = [];
    server.use(
      http.get('*/partner-imports/:id/rows', ({ request }) => {
        results.push(new URL(request.url).searchParams.get('result'));
        return HttpResponse.json({
          items: [],
          meta: { page: 1, limit: 20, total: 0, totalPages: 0 },
        });
      }),
    );
    renderPage();

    await selectOption('Result', 'Result: Skipped');

    await waitFor(() => expect(results).toEqual([null, 'SKIPPED']));
  });

  it('reads the rows of the error file from the API', async () => {
    const asked: string[] = [];
    server.use(
      http.get('*/partner-imports/:id/error-rows', ({ params }) => {
        asked.push(String(params.id));
        return HttpResponse.json([]);
      }),
    );
    renderPage();

    await userEvent.click(
      await screen.findByRole('button', {
        name: 'Download error file of import DanhBaDoiTac-MISA.xlsx',
      }),
    );

    await waitFor(() => expect(asked).toEqual([partnerImportFixture.id]));
  });

  it('tells the uploader that their newest import failed (3a)', async () => {
    answerImports([partnerImportFailedFixture, partnerImportFixture]);
    renderPage();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Import DanhBa-bo-sung-2028.xlsx failed at row 3. Upload the file again',
    );
  });

  it('says nothing of a failed import to another user', async () => {
    answerImports([{ ...partnerImportFailedFixture, createdBy: { id: 'u-2', name: 'Kế toán' } }]);
    await renderPageSignedIn();

    expect(
      await screen.findByRole('heading', { name: 'Import DanhBa-bo-sung-2028.xlsx' }),
    ).toBeVisible();
    expect(screen.queryByText(/failed at row 3/)).not.toBeInTheDocument();
  });

  it('says nothing of an older import that failed once a newer one has completed (3a)', async () => {
    const olderFailed = { ...partnerImportFailedFixture, createdAt: '2027-01-04T03:30:00.000Z' };
    answerImports([partnerImportFixture, olderFailed]);
    await renderPageSignedIn();

    expect(
      await screen.findByRole('heading', { name: 'Import DanhBaDoiTac-MISA.xlsx' }),
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'DanhBa-bo-sung-2028.xlsx · 04/01/2027 10:30' }),
    ).toBeVisible();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('leads to every row given a code, and starts over with another import (UC 4.6 step 5)', async () => {
    const asked = answerTwoPagesOf('assigned-codes', partnerImportAssignedRowFixture);
    answerImports([partnerImportFixture, partnerImportFailedFixture]);
    renderPage();

    const pager = await screen.findByRole('navigation', { name: 'Pages of the rows given a code' });
    expect(screen.getByText('Row 100: Công ty CP In Hoa Sen, new code DT00126')).toBeVisible();
    await userEvent.click(within(pager).getByRole('button', { name: 'Next page' }));
    expect(
      await screen.findByText('Row 200: Công ty CP In Hoa Sen, new code DT00126'),
    ).toBeVisible();
    await userEvent.click(
      screen.getByRole('button', { name: 'DanhBa-bo-sung-2028.xlsx · 06/01/2027 10:30' }),
    );

    expect(
      await screen.findByText('Row 100: Công ty CP In Hoa Sen, new code DT00126'),
    ).toBeVisible();
    expect(asked).toEqual(['pi-1 page 1', 'pi-1 page 2', 'pi-2 page 1']);
  });

  it('lists last the partners added without the bank account of their row (UC 4.6 step 5, QT-28 d)', async () => {
    server.use(
      http.get('*/partner-imports/:id/account-notes', () =>
        HttpResponse.json(partnerImportAccountNotePageFixture),
      ),
    );
    renderPage('', 'vi');

    const notes = await screen.findByRole('region', {
      name: 'Dòng chưa thêm được tài khoản ngân hàng',
    });
    expect(
      within(notes)
        .getAllByRole('listitem')
        .map(({ textContent }) => textContent),
    ).toEqual([
      'Dòng 6: NCC-09 Công ty TNHH Thiết bị An Phú. Chưa thêm tài khoản: ngân hàng không có trong danh mục. Hãy thêm tài khoản ở trang chi tiết đối tác',
    ]);
    const assigned = await screen.findByRole('region', { name: 'Dòng được tự cấp mã' });
    expect(assigned.compareDocumentPosition(notes)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(
      screen.queryByRole('navigation', {
        name: 'Chuyển trang danh sách dòng chưa thêm được tài khoản',
      }),
    ).not.toBeInTheDocument();
  });

  it('says nothing of the bank accounts when every one of the file was added', async () => {
    const view = await renderPageSignedIn();

    await screen.findByRole('region', { name: 'Rows given a code by the system' });
    await waitFor(() => expect(view.queryClient.isFetching()).toBe(0));

    expect(
      screen.queryByRole('region', { name: 'Rows whose bank account was not added' }),
    ).not.toBeInTheDocument();
  });

  it('leads to every row left without its account, and starts over with another import', async () => {
    const asked = answerAccountNotePages();
    answerImports([partnerImportFixture, partnerImportFailedFixture]);
    renderPage();

    const pager = await screen.findByRole('navigation', {
      name: 'Pages of the rows without their account',
    });
    expect(screen.getByText(/^Row 100: NCC-09/)).toBeVisible();
    await userEvent.click(within(pager).getByRole('button', { name: 'Next page' }));
    expect(await screen.findByText(/^Row 200: NCC-09/)).toBeVisible();
    await userEvent.click(
      screen.getByRole('button', { name: 'DanhBa-bo-sung-2028.xlsx · 06/01/2027 10:30' }),
    );

    expect(await screen.findByText(/^Row 100: NCC-09/)).toBeVisible();
    expect(asked).toEqual(['pi-1 page 1', 'pi-1 page 2', 'pi-2 page 1']);
  });

  it('keeps the rest of the result when the rows without their account cannot be read', async () => {
    server.use(
      http.get('*/partner-imports/:id/account-notes', () =>
        HttpResponse.json({ code: EApiErrorCode.Internal, requestId: 'req-7' }, { status: 400 }),
      ),
    );
    renderPage();

    expect(await screen.findByText(/req-7/)).toBeVisible();
    expect(screen.getByText('Row 1: Công ty CP In Hoa Sen, new code DT00126')).toBeVisible();
    expect(
      within(
        screen.getByRole('region', { name: 'Rows with errors, skipped or awaiting choice' }),
      ).getAllByRole('row'),
    ).toHaveLength(4);
  });

  it('sends the rows of the file and shows the new import while it runs (S1)', async () => {
    const bodies: unknown[] = [];
    const created: IPartnerImport = {
      ...partnerImportFixture,
      id: 'pi-9',
      fileName: 'DanhBa-moi.xlsx',
      status: EPartnerImportStatus.Pending,
      importedCount: 0,
      errorCount: 0,
      skippedCount: 0,
      pendingCount: 0,
    };
    server.use(
      http.post('*/partner-imports', async ({ request }) => {
        bodies.push(await request.json());
        answerImports([created, partnerImportFixture]);
        return HttpResponse.json(created, { status: 201 });
      }),
    );
    await renderPageSignedIn();
    const blob = await writeXlsxFile([
      partnerImportHeader('Tên đối tác *', 'Loại đối tác *', 'Là khách hàng'),
      ['Công ty CP In Hoa Sen', 'Tổ chức', 'Có'],
    ]).toBlob();

    await userEvent.upload(
      screen.getByLabelText('Excel file made from the template'),
      new File([blob], 'DanhBa-moi.xlsx', { type: XLSX_TYPE }),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Upload' }));

    expect(await screen.findByRole('heading', { name: 'Import DanhBa-moi.xlsx' })).toBeVisible();
    expect(
      screen.getByText('The system is reading the rows. The result appears when it is done'),
    ).toBeVisible();
    expect(bodies).toEqual([
      {
        fileName: 'DanhBa-moi.xlsx',
        rows: [
          {
            rowNumber: 1,
            cells: { name: 'Công ty CP In Hoa Sen', kind: 'Tổ chức', isCustomer: 'Có' },
          },
        ],
      },
    ]);
  });

  it('says the file holds too much data when the API finds it too large (2b)', async () => {
    server.use(
      http.post('*/partner-imports', () =>
        HttpResponse.json({ code: EApiErrorCode.PartnerImportTooLarge }, { status: 413 }),
      ),
    );
    await renderPageSignedIn();
    const blob = await writeXlsxFile([
      partnerImportHeader('Tên đối tác *', 'Loại đối tác *'),
      ['An Phát', 'Tổ chức'],
    ]).toBlob();

    await userEvent.upload(
      screen.getByLabelText('Excel file made from the template'),
      new File([blob], 'DanhBa.xlsx', { type: XLSX_TYPE }),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Upload' }));

    expect(
      await screen.findByText(
        'The file holds too much data to send at once. Split it into smaller files',
      ),
    ).toBeVisible();
  });
});

describe('ImportPartnersPage, who may use it', () => {
  /** The imports, their rows and the rows awaiting a choice that the page asks for. */
  const recordImportReads = (): string[] => {
    const reads: string[] = [];
    server.use(
      http.get('*/api/backend/partner-import*', ({ request }) => {
        reads.push(new URL(request.url).pathname);
        return HttpResponse.json({ code: EApiErrorCode.PermissionDenied }, { status: 403 });
      }),
    );
    return reads;
  };

  afterEach(() => {
    focusManager.setFocused(undefined);
    onlineManager.setOnline(true);
  });

  it.each([
    ['who may only look at partners', [EPermissionAction.View]],
    ['who may edit partners but not add them', [EPermissionAction.View, EPermissionAction.Update]],
    ['with no cell of FIN-03', []],
  ])(
    'tells a user %s that the page is not theirs, reads nothing, and has the server log it once (QT-19 c, FIN-01 NFR 11)',
    async (_who, actions) => {
      beSignedIn(actions.map((action) => composePermissionCode(EAuditModule.Fin03, action)));
      const checks = recordScreenChecks();
      const reads = recordImportReads();
      const { queryClient } = renderPage('?run=imp-1&tab=pending');

      expect(await screen.findByText('home')).toBeVisible();
      expect(screen.queryByRole('heading', { name: 'Import from Excel' })).not.toBeInTheDocument();
      await waitFor(() => {
        expect(checks).toHaveLength(1);
        expect(queryClient.isFetching()).toBe(0);
      });
      // The page was opened with a query, which the address the server records leaves out: one
      // with a query is refused unlogged.
      expect(checks).toEqual([
        {
          module: EAuditModule.Fin03,
          action: EPermissionAction.Create,
          path: '/catalogs/partners/import',
        },
      ]);
      expect(reads).toEqual([]);
    },
  );

  it('logs the refusal once a visit, however often the window comes back or the network returns', async () => {
    beSignedInWith();
    const checks = recordScreenChecks();
    const { queryClient } = renderPage();
    await waitFor(() => {
      expect(checks).toHaveLength(1);
      expect(queryClient.isFetching()).toBe(0);
    });

    act(() => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
      onlineManager.setOnline(false);
      onlineManager.setOnline(true);
    });
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));

    expect(checks).toHaveLength(1);
  });

  it('opens to a user who may create partners without asking the server about it', async () => {
    const checks = recordScreenChecks();
    const { queryClient } = await renderPageSignedIn();

    expect(await screen.findByRole('heading', { name: 'Import from Excel' })).toBeVisible();
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(checks).toEqual([]);
  });

  it('shows the imports and the rows awaiting, without anything to do, while the company is inactive', async () => {
    server.use(
      http.get('*/api/backend/auth/me', () =>
        HttpResponse.json({
          ...sessionUserFixture,
          activeCompany: { ...hoanLongFixture, isActive: false },
          permissions: [EPermissionAction.View, EPermissionAction.Create].map((action) =>
            composePermissionCode(EAuditModule.Fin03, action),
          ),
        }),
      ),
    );
    renderPage('?tab=pending');
    const card = within(await findCard());

    expect(card.getAllByText('Công ty TNHH Vật tư Minh An').length).toBeGreaterThan(0);
    expect(card.queryByText('Is it DT00125 Công ty TNHH Vật tư Minh An?')).not.toBeInTheDocument();
    expect(card.queryByRole('radio')).not.toBeInTheDocument();
    expect(card.queryByRole('button')).not.toBeInTheDocument();
    const suggestionRows = within(
      card.getByRole('group', { name: 'Suggested partners for row 5' }),
    ).getAllByRole('row');
    expect(suggestionRows.length).toBeGreaterThan(1);
    suggestionRows.forEach((row) => expect(row).not.toHaveAttribute('aria-selected'));
    await userEvent.click(screen.getByRole('tab', { name: 'Imports' }));
    expect(
      await screen.findByRole('heading', { name: 'Import DanhBaDoiTac-MISA.xlsx' }),
    ).toBeVisible();
    expect(screen.queryByRole('region', { name: 'Upload a file' })).not.toBeInTheDocument();
  });
});

/** The company switch of the app frame (FIN-01 UC 4.3), to Mindra. */
const SwitchToMindra = () => {
  const { mutate } = useSwitchCompanyMutation();
  return (
    <button onClick={() => mutate(mindraFixture.id)} type="button">
      switch
    </button>
  );
};

describe('ImportPartnersPage, switching the company', () => {
  let stopRecording = (): void => undefined;

  afterEach(() => {
    stopRecording();
    vi.useRealTimers();
  });

  /**
   * The switch moves the session to Mindra, where the user holds `atMindra` on FIN-03. Returns
   * each request sent once the server has switched. `whileAnswering` runs once the server has
   * switched, while its answer is still on its way back.
   */
  const recordAfterSwitch = (
    atMindra: EPermissionAction[],
    whileAnswering?: () => void,
  ): string[] => {
    const asked: string[] = [];
    let isSwitched = false;
    server.use(
      http.post('*/api/backend/auth/active-company', async () => {
        isSwitched = true;
        if (whileAnswering) {
          whileAnswering();
          // Long enough, in real time, for whatever the page sends meanwhile to reach the server.
          await delay(50);
        }
        return HttpResponse.json({
          ...sessionUserFixture,
          permissions: atMindra.map((action) => composePermissionCode(EAuditModule.Fin03, action)),
          activeCompany: mindraFixture,
        });
      }),
    );
    const record = ({ request }: { request: Request }): void => {
      if (isSwitched) asked.push(`${request.method} ${new URL(request.url).pathname}`);
    };
    server.events.on('request:start', record);
    stopRecording = () => {
      server.events.removeListener('request:start', record);
    };
    return asked;
  };

  /** The page beside the home page that the switch opens, as the app routes them. */
  const renderPageWithSwitch = () =>
    renderWithProviders(
      <>
        <SwitchToMindra />
        <Routes>
          <Route element={<p>home</p>} path="/" />
          <Route
            path="catalogs/partners/import"
            element={
              <AfterSession>
                <ImportPartnersPage />
              </AfterSession>
            }
          />
        </Routes>
      </>,
      { route: '/catalogs/partners/import', hasUrlMemory: true },
    );

  /** Switches to Mindra, then waits for the switch and for whatever it sets off. */
  const switchToMindra = async (queryClient: QueryClient): Promise<void> => {
    await userEvent.click(screen.getByRole('button', { name: 'switch' }));
    expect(await screen.findByText('home')).toBeInTheDocument();
    await waitFor(() => {
      expect(queryClient.isMutating()).toBe(0);
      expect(queryClient.isFetching()).toBe(0);
    });
  };

  it('asks nothing at Mindra when a user who was refused the page at Hoàn Long switches to Mindra (FIN-01 NFR 11)', async () => {
    beSignedInWith();
    const checks = recordScreenChecks();
    const askedAfterSwitch = recordAfterSwitch([EPermissionAction.View]);
    const { queryClient } = renderPageWithSwitch();
    expect(await screen.findByText('home')).toBeVisible();
    await waitFor(() => {
      expect(checks).toHaveLength(1);
      expect(queryClient.isFetching()).toBe(0);
    });

    await switchToMindra(queryClient);

    // A check sent now would log, at Mindra, the refusal of a page the user never opened there.
    expect(askedAfterSwitch).toEqual([]);
    expect(checks).toHaveLength(1);
  });

  it('reads nothing at Mindra when a user who may import at Hoàn Long switches to Mindra, where they may not (FIN-01 NFR 11)', async () => {
    const checks = recordScreenChecks();
    const askedAfterSwitch = recordAfterSwitch([]);
    const { queryClient } = renderPageWithSwitch();
    expect(await screen.findByRole('heading', { name: 'Import from Excel' })).toBeVisible();
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));

    await switchToMindra(queryClient);

    // Mindra opens no catalog for this user: each read sent there once the switch is answered
    // would be refused and logged.
    expect(askedAfterSwitch).toEqual([]);
    expect(checks).toEqual([]);
  });

  it('reads nothing at Mindra when the poll of a running import falls due while the switch is answered (FIN-01 NFR 11)', async () => {
    // Only the polls are faked, and they move on with real time too, so `waitFor` checks again.
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setInterval', 'clearInterval'] });
    answerImports([runningImport('pi-9', 'DanhBa-moi.xlsx')]);
    const checks = recordScreenChecks();
    const askedAfterSwitch = recordAfterSwitch([], () => {
      vi.advanceTimersByTime(PARTNER_IMPORT_POLL_MS);
    });
    const { queryClient } = renderPageWithSwitch();
    expect(await screen.findByRole('heading', { name: 'Import DanhBa-moi.xlsx' })).toBeVisible();
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));

    await switchToMindra(queryClient);

    // The server already works at Mindra, where this user holds no FIN-03 cell: a read of the
    // import sent now would be refused and logged there.
    expect(askedAfterSwitch).toEqual([]);
    expect(checks).toEqual([]);
  });
});

describe('ImportPartnersPage, tab "Dòng chờ chọn"', () => {
  it('shows each row with what it holds and the partner it may be (S3)', async () => {
    renderPage('?tab=pending');
    const card = within(await findCard());

    expect(screen.getByRole('tab', { name: 'Awaiting choice · 1' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(card.getByText('Code in the file DT00131 · Supplier')).toBeVisible();
    expect(card.getByText('Cty Minh An')).toBeVisible();
    expect(card.getAllByText('None').length).toBeGreaterThan(0);
    expect(card.getByText('Is it DT00125 Công ty TNHH Vật tư Minh An?')).toBeVisible();
    // The grid and the phone cards each hold the radio button; CSS shows one of them.
    card.getAllByRole('radio', { name: 'Select DT00125' }).forEach((radio) => {
      expect(radio).toBeChecked();
    });
  });

  it('shows the numbers of a person as the API masks them (QT-34 a)', async () => {
    const [row] = partnerImportPendingRowPageFixture.items;
    if (!row) throw new Error('The fixtures hold a pending row');
    answerPendingRows([
      {
        ...pendingRowWith({ taxCode: '******4567' }),
        cells: {
          ...row.cells,
          kind: 'Cá nhân',
          taxCode: '********2345',
          identityNo: '********9012',
        },
      },
    ]);
    renderPage('?tab=pending');
    const card = within(await findCard());

    expect(card.getByText('********2345')).toBeVisible();
    expect(card.getByText('********9012')).toBeVisible();
    expect(card.getAllByText(/^(MST |Tax code )?\*{6}4567$/).length).toBeGreaterThan(0);
  });

  it('uses the partner picked, and says so in the corner as the row leaves the list', async () => {
    const bodies = recordChoices('DT00125');
    renderPage('?tab=pending');

    await userEvent.click(
      within(await findCard()).getByRole('button', { name: 'Use this partner' }),
    );

    expect(
      await findToast(
        'Used DT00125. The name Cty Minh An is kept as another name, the code DT00131 as an old code',
      ),
    ).toBeVisible();
    expect(bodies).toEqual([{ action: EPartnerImportRowAction.UseExisting, partnerId: 'pt-125' }]);
    expect(await screen.findByText('No rows awaiting a choice')).toBeVisible();
  });

  it.each<[string | null, string | null, string]>([
    [
      'Cty Minh An',
      'DT00131',
      'Đã dùng DT00125. Tên Cty Minh An được lưu làm tên gọi khác, mã DT00131 được lưu làm mã cũ',
    ],
    ['Cty Minh An', null, 'Đã dùng DT00125. Tên Cty Minh An được lưu làm tên gọi khác'],
    [null, 'DT00131', 'Đã dùng DT00125. Mã DT00131 được lưu làm mã cũ'],
    [null, null, 'Đã dùng DT00125'],
  ])(
    'says what the partner used keeps of the row: the name %s, the code %s (step 6)',
    async (savedAlias, savedOldCode, text) => {
      recordChoices('DT00125', { savedAlias, savedOldCode });
      renderPage('?tab=pending', 'vi');

      await userEvent.click(await screen.findByRole('button', { name: 'Dùng đối tác này' }));

      expect(await findToast(text)).toBeVisible();
    },
  );

  it('adds nobody when the code of the row is taken, and the row still waits (6c)', async () => {
    server.use(
      http.post('*/partner-import-rows/:id/resolve', () =>
        HttpResponse.json(
          { code: EApiErrorCode.PartnerCodeTaken, mentions: ['DT00131'] },
          { status: 409 },
        ),
      ),
    );
    renderPage('?tab=pending', 'vi');

    await userEvent.click(
      await screen.findByRole('button', { name: 'Không phải, thêm đối tác mới' }),
    );
    // What the button does with the pair, by who presses it (UC 4.6 step 6).
    expect(
      screen.getByText('Kế toán chọn Không phải, thêm đối tác mới thì cặp này được ghi nhớ'),
    ).toBeVisible();
    expect(
      screen.getByText(
        'Người không phải kế toán chọn thì hệ thống tạo đề xuất gộp, chờ kế toán quyết',
      ),
    ).toBeVisible();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Mã đối tác DT00131 đã có. Hãy chọn "Dùng đối tác này" hoặc "Bỏ qua dòng này"',
    );
    expect(screen.getByRole('tab', { name: 'Dòng chờ chọn · 1' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Dùng đối tác này' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Bỏ qua dòng này' })).toBeEnabled();
  });

  it('creates a new partner from the row', async () => {
    const bodies = recordChoices();
    renderPage('?tab=pending');

    await userEvent.click(
      within(await findCard()).getByRole('button', { name: 'No, add a new partner' }),
    );

    expect(await findToast(ADDED_FROM_ROW_5)).toBeVisible();
    expect(bodies).toEqual([{ action: EPartnerImportRowAction.CreateNew }]);
  });

  it.each([
    [
      'tells whoever is no accountant that the pairs wait for one',
      ['DT00125', 'DT00126'],
      'Đã tạo đề xuất gộp để kế toán xem lại',
    ],
    ['tells nothing more when an accountant added the partner', [], ''],
  ])('%s (step 6, QT-22 f)', async (_case, others, more) => {
    const createdMergeSuggestions = others.map((code) => ({
      id: `pms-${code}`,
      other: { id: `pt-${code}`, code, name: code },
    }));
    recordChoices('DT00126', { createdMergeSuggestions });
    renderPage('?tab=pending', 'vi');

    await userEvent.click(
      await screen.findByRole('button', { name: 'Không phải, thêm đối tác mới' }),
    );

    const added = 'Đã thêm đối tác DT00126 từ dòng 5 của lượt nhập DanhBaDoiTac-MISA.xlsx';
    const told = (await findToast(added)).closest('[role="status"]');
    expect(told?.textContent).toBe(`${added}${more}`);
  });

  it('counts 0 rows awaiting and 3 imported once row 5 creates a partner (S3)', async () => {
    // The API counts the choice only once it is sent: the page has to read the counts again.
    let isDecided = false;
    const decided = { ...partnerImportFixture, importedCount: 3, pendingCount: 0 };
    const current = () => (isDecided ? decided : partnerImportFixture);
    server.use(
      http.get('*/partner-imports', () =>
        HttpResponse.json({
          items: [current()],
          meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
        }),
      ),
      http.get('*/partner-imports/:id', () => HttpResponse.json(current())),
      http.get('*/partner-import-rows/pending', () =>
        HttpResponse.json(isDecided ? NO_PENDING_ROWS : partnerImportPendingRowPageFixture),
      ),
      http.post('*/partner-import-rows/:id/resolve', () => {
        isDecided = true;
        return HttpResponse.json({
          ...partnerImportPendingRowFixture,
          result: EPartnerImportRowResult.Imported,
          reason: null,
          partner: { id: 'pt-131', code: 'DT00131', name: 'Cty Minh An' },
        });
      }),
    );
    renderPage('?tab=pending');
    expect(await screen.findByRole('tab', { name: 'Awaiting choice · 1' })).toBeVisible();

    await userEvent.click(
      within(await findCard()).getByRole('button', { name: 'No, add a new partner' }),
    );

    expect(await findToast(ADDED_FROM_ROW_5)).toBeVisible();
    expect(await screen.findByText('No rows awaiting a choice')).toBeVisible();
    expect(await screen.findByRole('tab', { name: 'Awaiting choice · 0' })).toBeVisible();
    await userEvent.click(screen.getByRole('tab', { name: 'Imports' }));
    await waitFor(() =>
      expect(readTiles('Import DanhBaDoiTac-MISA.xlsx')).toEqual([
        ['Total rows', '5'],
        ['Imported', '3'],
        ['Errors', '1'],
        ['Skipped', '1'],
        ['Awaiting choice', '0'],
      ]),
    );
  });

  it('lists the row under its import once it was added without its bank account (QT-28 d)', async () => {
    let isDecided = false;
    server.use(
      http.get('*/partner-imports/:id/account-notes', () =>
        HttpResponse.json(
          isDecided
            ? partnerImportAccountNotePageFixture
            : { items: [], meta: { page: 1, limit: 100, total: 0, totalPages: 0 } },
        ),
      ),
      http.post('*/partner-import-rows/:id/resolve', () => {
        isDecided = true;
        return HttpResponse.json({
          ...partnerImportPendingRowFixture,
          ...decideAs({ action: EPartnerImportRowAction.CreateNew }, 'DT00131', NOTHING_MORE),
        });
      }),
    );
    const { queryClient } = await renderPageSignedIn();
    await screen.findByRole('region', { name: 'Rows given a code by the system' });
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(screen.queryByText(/^Row 6: NCC-09/)).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('tab', { name: /^Awaiting choice/ }));
    await userEvent.click(
      within(await findCard()).getByRole('button', { name: 'No, add a new partner' }),
    );
    expect(await findToast(ADDED_FROM_ROW_5)).toBeVisible();
    await userEvent.click(screen.getByRole('tab', { name: 'Imports' }));

    expect(await screen.findByText(/^Row 6: NCC-09/)).toBeVisible();
  });

  it('asks before creating a partner with the tax code of a group company (QT-22 d)', async () => {
    answerPendingRows([pendingRowWith({ isInternal: true })]);
    const bodies = recordChoices();
    renderPage('?tab=pending');

    await userEvent.click(
      within(await findCard()).getByRole('button', { name: 'No, add a new partner' }),
    );
    const dialog = within(await screen.findByRole('dialog'));
    expect(dialog.getByText(/This tax code belongs to DT00125, a group company/)).toBeVisible();
    await userEvent.click(dialog.getByRole('button', { name: 'Add anyway' }));

    await waitFor(() => expect(bodies).toEqual([{ action: EPartnerImportRowAction.CreateNew }]));
  });

  it('skips a row only with a reason', async () => {
    const bodies = recordChoices();
    renderPage('?tab=pending');

    await userEvent.click(within(await findCard()).getByRole('button', { name: 'Skip this row' }));
    const dialog = within(await screen.findByRole('dialog'));
    await userEvent.click(dialog.getByRole('button', { name: 'Skip this row' }));
    expect(await dialog.findByText('Reason is missing. Enter Reason')).toBeVisible();
    await userEvent.type(dialog.getByLabelText('Reason'), ' Đã ngừng giao dịch ');
    await userEvent.click(dialog.getByRole('button', { name: 'Skip this row' }));

    expect(await findToast('Row 5 of the import DanhBaDoiTac-MISA.xlsx skipped')).toBeVisible();
    expect(bodies).toEqual([
      { action: EPartnerImportRowAction.Skip, reason: 'Đã ngừng giao dịch' },
    ]);
  });

  it('sends nothing for an inactive partner when the user cannot use it again (QT-22 g)', async () => {
    answerPendingRows([pendingRowWith({ status: EPartnerStatus.Inactive })]);
    const bodies = recordChoices();
    await renderPageSignedIn('?tab=pending');
    const card = within(await findCard());

    expect(card.getByText('Công ty TNHH Vật tư Minh An (Inactive)')).toBeVisible();
    await userEvent.click(card.getByRole('button', { name: 'Use this partner' }));

    expect(card.getByRole('alert')).toHaveTextContent(
      'Partner DT00125 is inactive. Ask an accountant to make it active again',
    );
    expect(bodies).toEqual([]);
    // The row stays, and still counts as waiting.
    expect(screen.getByRole('tab', { name: 'Awaiting choice · 1' })).toBeVisible();
  });

  it('uses an inactive partner again once an accountant confirms (QT-22 g)', async () => {
    beSignedInWith(EPermissionAction.Create, EPermissionAction.Delete);
    answerPendingRows([pendingRowWith({ status: EPartnerStatus.Inactive })]);
    const bodies = recordChoices('DT00125');
    await renderPageSignedIn('?tab=pending');

    await userEvent.click(
      within(await findCard()).getByRole('button', { name: 'Use this partner' }),
    );
    const dialog = within(await screen.findByRole('dialog'));
    expect(dialog.getByText('Partner DT00125 is inactive. Use it again?')).toBeVisible();
    await userEvent.click(dialog.getByRole('button', { name: 'Use again' }));

    await waitFor(() =>
      expect(bodies).toEqual([
        { action: EPartnerImportRowAction.UseExisting, partnerId: 'pt-125', reactivate: true },
      ]),
    );
  });

  it('sends nothing when using an inactive partner again is cancelled (QT-22 g)', async () => {
    beSignedInWith(EPermissionAction.Create, EPermissionAction.Delete);
    answerPendingRows([pendingRowWith({ status: EPartnerStatus.Inactive })]);
    const bodies = recordChoices('DT00125');
    const view = await renderPageSignedIn('?tab=pending');

    await userEvent.click(
      within(await findCard()).getByRole('button', { name: 'Use this partner' }),
    );
    const dialog = within(await screen.findByRole('dialog'));
    expect(dialog.getByText('Partner DT00125 is inactive. Use it again?')).toBeVisible();
    await userEvent.click(dialog.getByRole('button', { name: 'No' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    // A choice sent would still be on its way, or would be recorded.
    expect(view.queryClient.isMutating()).toBe(0);
    expect(bodies).toEqual([]);
  });

  it('names the merged partner a suggestion matched (QT-21 f)', async () => {
    const [row] = partnerImportPendingRowPageFixture.items;
    const [suggestion] = partnerImportPendingRowFixture.suggestions;
    if (!row || !suggestion) throw new Error('The fixtures hold a pending row and its suggestion');
    const matchedMerged = { id: 'pt-90', code: 'DT00090', name: 'Vật tư Minh An cũ' };
    answerPendingRows([{ ...row, suggestions: [{ ...suggestion, matchedMerged }] }]);
    renderPage('?tab=pending');
    const card = within(await findCard());

    // The grid and the phone cards each say so; CSS shows one of them.
    const notes = card.getAllByText('matched DT00090, which was merged into this partner');
    expect(notes).toHaveLength(2);
  });

  it('names what a suggestion matched on in the words of the add form (QT-21 d)', async () => {
    const [row] = partnerImportPendingRowPageFixture.items;
    const [suggestion] = partnerImportPendingRowFixture.suggestions;
    if (!row || !suggestion) throw new Error('The fixtures hold a pending row and its suggestion');
    const signals = [EPartnerDuplicateSignal.IdentityNo, EPartnerDuplicateSignal.BankAccount];
    answerPendingRows([{ ...row, suggestions: [{ ...suggestion, signals }] }]);
    renderPage('?tab=pending');
    const card = within(await findCard());
    const suggestions = within(card.getByRole('group', { name: 'Suggested partners for row 5' }));

    const grid = within(suggestions.getByRole('table'));
    expect(grid.getByRole('columnheader', { name: 'Matched on' })).toBeInTheDocument();
    expect(grid.getByText('ID number, Account number')).toBeInTheDocument();
    expect(
      within(suggestions.getByRole('list')).getByText(
        'Tax code 0101234567 · matched on ID number, Account number',
      ),
    ).toBeInTheDocument();
  });

  it('says why when someone else decided the row first', async () => {
    server.use(
      http.post('*/partner-import-rows/:id/resolve', () => {
        answerPendingRows([]);
        return HttpResponse.json({ code: EApiErrorCode.PartnerImportRowDecided }, { status: 409 });
      }),
    );
    renderPage('?tab=pending');

    await userEvent.click(
      within(await findCard()).getByRole('button', { name: 'Use this partner' }),
    );

    // Told at once on the card, then above the list once that is read again without the row.
    await waitFor(() => expect(screen.getByText('No rows awaiting a choice')).toBeVisible());
    const told = screen.getByText('Someone else has just done this. Reload the page');
    expect(told.closest('[role="alert"]')).toHaveFocus();
  });

  it('says why a choice was refused before the rows are read again', async () => {
    server.use(
      http.post('*/partner-import-rows/:id/resolve', () =>
        HttpResponse.json({ code: EApiErrorCode.PermissionDenied }, { status: 403 }),
      ),
    );
    const { queryClient } = renderPage('?tab=pending');
    const card = within(await findCard());
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    server.use(http.get('*/partner-import-rows/pending', async () => delay('infinite')));

    await userEvent.click(card.getByRole('button', { name: 'Skip this row' }));
    const dialog = within(await screen.findByRole('dialog'));
    await userEvent.type(dialog.getByLabelText('Reason'), 'Đã ngừng giao dịch');
    await userEvent.click(dialog.getByRole('button', { name: 'Skip this row' }));

    expect(await dialog.findByRole('alert')).toHaveTextContent(
      'You do not have permission to do this. Contact your administrator',
    );
    expect(dialog.getByRole('button', { name: 'Skip this row' })).toBeEnabled();
    expect(queryClient.isFetching()).toBeGreaterThan(0);
  });
});

describe('ImportPartnersPage, uploading', () => {
  it('shows the new import in place of the one picked before, and empties the card (S1)', async () => {
    const created = runningImport('pi-9', 'DanhBa-moi.xlsx');
    answerImports([partnerImportFixture, partnerImportFailedFixture]);
    server.use(
      http.post('*/partner-imports', () => {
        answerImports([created, partnerImportFixture, partnerImportFailedFixture]);
        return HttpResponse.json(created, { status: 201 });
      }),
    );
    renderPage(`?run=${partnerImportFailedFixture.id}`);
    expect(
      await screen.findByRole('heading', { name: 'Import DanhBa-bo-sung-2028.xlsx' }),
    ).toBeVisible();

    await uploadFile('DanhBa-moi.xlsx');

    expect(await screen.findByRole('heading', { name: 'Import DanhBa-moi.xlsx' })).toBeVisible();
    expect(
      screen.queryByRole('button', { name: 'Remove DanhBa-moi.xlsx' }),
    ).not.toBeInTheDocument();
  });

  it('lists the rows without their account from the first one, whatever page was shown before', async () => {
    const created: IPartnerImport = {
      ...partnerImportFixture,
      id: 'pi-9',
      fileName: 'DanhBa-moi.xlsx',
    };
    const asked = answerAccountNotePages();
    answerImports([partnerImportFixture]);
    server.use(
      http.post('*/partner-imports', () => {
        answerImports([created, partnerImportFixture]);
        return HttpResponse.json(created, { status: 201 });
      }),
    );
    await renderPageSignedIn(`?run=${partnerImportFixture.id}&accountsPage=2`);
    expect(await screen.findByText(/^Row 200: NCC-09/)).toBeVisible();

    await uploadFile('DanhBa-moi.xlsx');

    expect(await screen.findByText(/^Row 100: NCC-09/)).toBeVisible();
    expect(asked).toEqual(['pi-1 page 2', 'pi-9 page 1']);
  });

  it('keeps the upload going while the other tab is shown', async () => {
    let release: (() => void) | undefined;
    const released = new Promise<void>((resolve) => {
      release = resolve;
    });
    const created = runningImport('pi-9', 'DanhBa-moi.xlsx');
    server.use(
      http.post('*/partner-imports', async () => {
        await released;
        answerImports([created, partnerImportFixture]);
        return HttpResponse.json(created, { status: 201 });
      }),
    );
    await renderPageSignedIn();

    await uploadFile('DanhBa-moi.xlsx');
    await userEvent.click(screen.getByRole('tab', { name: /^Awaiting choice/ }));
    await userEvent.click(screen.getByRole('tab', { name: 'Imports' }));

    expect(await screen.findByRole('button', { name: 'Uploading…' })).toBeDisabled();
    release?.();
    expect(await screen.findByRole('heading', { name: 'Import DanhBa-moi.xlsx' })).toBeVisible();
  });

  it('drops the reason the API refused a file once another one is chosen', async () => {
    server.use(
      http.post('*/partner-imports', () =>
        HttpResponse.json({ code: EApiErrorCode.PartnerImportTooLarge }, { status: 413 }),
      ),
    );
    await renderPageSignedIn();
    await uploadFile('DanhBa.xlsx');
    expect(await screen.findByText(/too much data/)).toBeVisible();

    await chooseFile('DanhBa-nho.xlsx');

    expect(screen.queryByText(/too much data/)).not.toBeInTheDocument();
  });

  it('reads the imports again on "Reload": the one of a lost upload may have been made', async () => {
    answerImports([partnerImportFixture]);
    server.use(http.post('*/partner-imports', () => HttpResponse.error()));
    const { queryClient } = await renderPageSignedIn();
    await uploadFile('DanhBa-moi.xlsx');
    await screen.findByText('Could not connect to Finny. Check the network, then press Reload');
    // The failure read the imports again too, while the connection was still down.
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    answerImports([
      { ...partnerImportFixture, id: 'pi-9', fileName: 'DanhBa-moi.xlsx' },
      partnerImportFixture,
    ]);

    await userEvent.click(screen.getByRole('button', { name: 'Reload' }));

    expect(await screen.findByRole('heading', { name: 'Import DanhBa-moi.xlsx' })).toBeVisible();
  });

  it('takes a file dropped on the picker, and uploads it', async () => {
    const bodies: unknown[] = [];
    const created = runningImport('pi-9', 'DanhBa-keo-tha.xlsx');
    server.use(
      http.post('*/partner-imports', async ({ request }) => {
        bodies.push(await request.json());
        answerImports([created, partnerImportFixture]);
        return HttpResponse.json(created, { status: 201 });
      }),
    );
    await renderPageSignedIn();

    fireEvent.drop(screen.getByText('Drag a file here or click to choose one'), {
      dataTransfer: { files: [await templateFile('DanhBa-keo-tha.xlsx')] },
    });

    expect(screen.getByText('DanhBa-keo-tha.xlsx')).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Upload' }));
    expect(
      await screen.findByRole('heading', { name: 'Import DanhBa-keo-tha.xlsx' }),
    ).toBeVisible();
    expect(bodies).toEqual([
      {
        fileName: 'DanhBa-keo-tha.xlsx',
        rows: [{ rowNumber: 1, cells: { name: 'An Phát', kind: 'Tổ chức' } }],
      },
    ]);
  });

  it('says in Vietnamese that a file is not the template, and sends nothing (2a)', async () => {
    let posts = 0;
    server.use(
      http.post('*/partner-imports', () => {
        posts += 1;
        return HttpResponse.json(runningImport('pi-9', 'DanhBa-thang-1.xlsx'), { status: 201 });
      }),
    );
    await renderPageSignedIn('', 'vi');
    // Every column a file must have but "Mã số thuế".
    const blob = await writeXlsxFile([
      partnerImportHeader('Mã đối tác', 'Loại đối tác *').filter((name) => name !== 'Mã số thuế'),
      ['DT00125', 'Tổ chức'],
    ]).toBlob();
    const input = screen.getByLabelText('Tệp Excel theo mẫu');

    await userEvent.upload(input, new File([blob], 'DanhBa-thang-1.xlsx', { type: XLSX_TYPE }));
    await userEvent.click(screen.getByRole('button', { name: 'Tải lên' }));

    expect(await screen.findByRole('alert')).toBeVisible();
    expect(input).toHaveAccessibleDescription('Tệp không đúng mẫu. Hãy tải tệp mẫu và nhập lại');
    expect(input).toBeInvalid();
    expect(posts).toBe(0);
  });

  describe('until the import uploaded stops', () => {
    afterEach(() => {
      vi.useRealTimers();
    });

    it('shows the import while it waits and runs, then its counts and the rows it did not write (S1)', async () => {
      vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
      const older = {
        ...partnerImportFixture,
        id: 'pi-0',
        fileName: 'DanhBa-cu.xlsx',
        createdAt: '2027-01-04T02:00:00.000Z',
      };
      const waiting = runningImport(partnerImportFixture.id, 'DanhBaDoiTac-MISA.xlsx');
      // What the API knows of the new import: nothing before the upload.
      let uploaded: IPartnerImport | null = null;
      const bodies: unknown[] = [];
      server.use(
        http.get('*/partner-imports', () => {
          const items = uploaded ? [uploaded, older] : [older];
          return HttpResponse.json({
            items,
            meta: { page: 1, limit: 20, total: items.length, totalPages: 1 },
          });
        }),
        http.get('*/partner-imports/:id', ({ params }) =>
          HttpResponse.json(params.id === older.id ? older : uploaded),
        ),
        http.post('*/partner-imports', async ({ request }) => {
          bodies.push(await request.json());
          uploaded = waiting;
          return HttpResponse.json(waiting, { status: 201 });
        }),
      );
      const view = renderPage();
      expect(await screen.findByRole('heading', { name: 'Import DanhBa-cu.xlsx' })).toBeVisible();

      await userEvent.upload(
        screen.getByLabelText('Excel file made from the template'),
        await exampleFile(),
      );
      await userEvent.click(screen.getByRole('button', { name: 'Upload' }));

      const summary = await screen.findByRole('region', { name: 'Import DanhBaDoiTac-MISA.xlsx' });
      expect(within(summary).getByText('Waiting')).toBeVisible();
      expect(
        within(summary).getByText(
          'The system is reading the rows. The result appears when it is done',
        ),
      ).toBeVisible();
      expect(bodies).toMatchObject([
        {
          fileName: 'DanhBaDoiTac-MISA.xlsx',
          rows: [1, 2, 3, 4, 5].map((rowNumber) => ({ rowNumber })),
        },
      ]);

      await pollAfter(view.queryClient, () => {
        uploaded = { ...waiting, status: EPartnerImportStatus.Processing };
      });
      expect(await within(summary).findByText('Processing')).toBeVisible();

      await pollAfter(view.queryClient, () => {
        uploaded = partnerImportFixture;
      });
      expect(await within(summary).findByText('Completed')).toBeVisible();

      expect(readTiles('Import DanhBaDoiTac-MISA.xlsx')).toEqual([
        ['Total rows', '5'],
        ['Imported', '2'],
        ['Errors', '1'],
        ['Skipped', '1'],
        ['Awaiting choice', '1'],
      ]);
      await waitFor(() =>
        expect(readRowTable()).toEqual([
          ['3', 'DT00128', '', 'Error', 'Partner name is missing. Enter it', ''],
          ['4', 'DT00125', 'Minh An', 'Skipped', 'The partner code already exists', ''],
          [
            '5',
            'DT00131',
            'Cty Minh An',
            'Awaiting choice',
            'Handle it in the Awaiting choice tab',
            'DT00125 Công ty TNHH Vật tư Minh An',
          ],
        ]),
      );
      expect(
        await screen.findByText('Row 1: Công ty CP In Hoa Sen, new code DT00126'),
      ).toBeVisible();
      const imports = within(screen.getByRole('region', { name: 'Imports' }));
      const [, newest] = imports.getAllByRole('row');
      if (!newest) throw new Error('The list holds the imports');
      expect(
        within(newest).getByRole('button', { name: 'DanhBaDoiTac-MISA.xlsx · 05/01/2027 09:00' }),
      ).toBeVisible();
      expect(within(newest).getByText('Completed')).toBeVisible();
    });
  });
});

describe('ImportPartnersPage, the imports and their rows', () => {
  it('goes back to the last page of imports when the one asked for is past it', async () => {
    const pages: number[] = [];
    server.use(
      http.get('*/partner-imports', ({ request }) => {
        const page = pageAsked(request);
        pages.push(page);
        return HttpResponse.json({
          items: page === 1 ? [partnerImportFixture] : [],
          meta: { page, limit: 20, total: 1, totalPages: 1 },
        });
      }),
    );
    renderPage('?runsPage=3');

    expect(
      await screen.findByRole('heading', { name: 'Import DanhBaDoiTac-MISA.xlsx' }),
    ).toBeVisible();
    expect(pages.slice(0, 2)).toEqual([3, 1]);
  });

  it('lists the next page of imports, and shows the first import of that page', async () => {
    const picked = {
      ...partnerImportFixture,
      id: 'pi-0',
      fileName: 'DanhBa-thang-12.xlsx',
      createdAt: '2027-01-04T02:00:00.000Z',
    };
    const nextPageFirst = {
      ...partnerImportFixture,
      id: 'pi-00',
      fileName: 'DanhBa-cu.xlsx',
      createdAt: '2027-01-03T02:00:00.000Z',
    };
    const pages: number[] = [];
    server.use(
      http.get('*/partner-imports', ({ request }) => {
        const page = pageAsked(request);
        pages.push(page);
        return HttpResponse.json({
          items: page === 2 ? [nextPageFirst] : [partnerImportFixture, picked],
          meta: { page, limit: 20, total: 21, totalPages: 2 },
        });
      }),
      http.get('*/partner-imports/:id', ({ params }) =>
        HttpResponse.json(
          [partnerImportFixture, picked, nextPageFirst].find(({ id }) => id === params.id),
        ),
      ),
    );
    renderPage();
    // An import picked on the first page does not stay shown under the second.
    await userEvent.click(
      await screen.findByRole('button', { name: 'DanhBa-thang-12.xlsx · 04/01/2027 09:00' }),
    );
    expect(
      await screen.findByRole('heading', { name: 'Import DanhBa-thang-12.xlsx' }),
    ).toBeVisible();

    await userEvent.click(
      within(screen.getByRole('navigation', { name: 'Pages of the import list' })).getByRole(
        'button',
        { name: 'Next page' },
      ),
    );

    expect(await screen.findByRole('heading', { name: 'Import DanhBa-cu.xlsx' })).toBeVisible();
    expect(pages).toContain(2);
    expect(
      screen.getByRole('button', { name: 'DanhBa-cu.xlsx · 03/01/2027 09:00' }),
    ).toHaveAttribute('aria-current', 'true');
    expect(
      screen.queryByRole('button', { name: /^DanhBa-thang-12\.xlsx/ }),
    ).not.toBeInTheDocument();
  });

  describe('the files it builds', () => {
    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('saves the template as a workbook', async () => {
      const toUrl = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:template');
      const click = vi
        .spyOn(HTMLAnchorElement.prototype, 'click')
        .mockImplementation(() => undefined);
      await renderPageSignedIn();

      await userEvent.click(screen.getByRole('button', { name: 'Download template' }));

      await waitFor(() => expect(click).toHaveBeenCalledTimes(1));
      expect(toUrl).toHaveBeenCalledWith(expect.any(Blob));
      const [link] = click.mock.contexts;
      expect(link).toHaveAttribute('href', 'blob:template');
      expect(link).toHaveAttribute('download', 'Partner-import-template.xlsx');
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    it('says under its button when the template could not be written', async () => {
      vi.spyOn(URL, 'createObjectURL').mockImplementation(() => {
        throw new Error('No space left on the device');
      });
      await renderPageSignedIn();

      await userEvent.click(screen.getByRole('button', { name: 'Download template' }));

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'The file could not be created. Try again',
      );
      expect(screen.getByRole('button', { name: 'Download template' })).toBeEnabled();
    });

    it('says so when the error file could not be written', async () => {
      vi.spyOn(URL, 'createObjectURL').mockImplementation(() => {
        throw new Error('No space left on the device');
      });
      renderPage();

      await userEvent.click(
        await screen.findByRole('button', {
          name: 'Download error file of import DanhBaDoiTac-MISA.xlsx',
        }),
      );

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'The file could not be created. Try again',
      );
    });
  });

  it.each([
    ['rows', 'rowsPage', partnerImportRowPageFixture],
    ['assigned-codes', 'assignedPage', partnerImportAssignedCodePageFixture],
    ['account-notes', 'accountsPage', partnerImportAccountNotePageFixture],
  ])(
    'goes back to the last page of the %s of an import when the one asked for is past it',
    async (list, param, lastPage) => {
      const pages: number[] = [];
      server.use(
        http.get(`*/partner-imports/:id/${list}`, ({ request }) => {
          const page = pageAsked(request);
          pages.push(page);
          return HttpResponse.json(
            page === 1 ? lastPage : { items: [], meta: { ...lastPage.meta, page } },
          );
        }),
      );
      renderPage(`?run=${partnerImportFixture.id}&${param}=4`);

      await waitFor(() => expect(pages).toContain(1));
      expect(pages[0]).toBe(4);
    },
  );

  it('keeps the import shown once its rows are narrowed, though a newer one comes first', async () => {
    const view = renderPage();
    await selectOption('Result', 'Result: Skipped');
    answerImports([runningImport('pi-9', 'DanhBa-moi.xlsx'), partnerImportFixture]);

    await view.queryClient.invalidateQueries();

    expect(await screen.findByRole('button', { name: /^DanhBa-moi\.xlsx/ })).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Import DanhBaDoiTac-MISA.xlsx' })).toBeVisible();
  });

  it('shows another import from its item on a phone', async () => {
    answerImports([partnerImportFixture, partnerImportFailedFixture]);
    renderPage();

    await userEvent.click(
      await screen.findByRole('button', { name: /^Excel · DanhBa-bo-sung-2028\.xlsx/ }),
    );

    expect(
      await screen.findByRole('heading', { name: 'Import DanhBa-bo-sung-2028.xlsx' }),
    ).toBeVisible();
  });

  it('offers no error file for a sync run: it is corrected in the other system', async () => {
    answerImports([
      {
        ...partnerImportFixture,
        source: EPartnerImportSource.Sync,
        fileName: null,
        externalSystem: 'Lark',
      },
    ]);
    renderPage();

    expect(await screen.findByRole('heading', { name: 'Import Lark' })).toBeVisible();
    expect(await screen.findByText('Row 1: Công ty CP In Hoa Sen, new code DT00126')).toBeVisible();
    expect(screen.queryByRole('button', { name: /^Download error file/ })).not.toBeInTheDocument();
  });

  it('says why the error file could not be made', async () => {
    server.use(
      http.get('*/partner-imports/:id/error-rows', () =>
        HttpResponse.json({ message: 'Internal', requestId: 'req-rows' }, { status: 500 }),
      ),
    );
    renderPage();

    await userEvent.click(
      await screen.findByRole('button', {
        name: 'Download error file of import DanhBaDoiTac-MISA.xlsx',
      }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(composeUnexpected('req-rows'));
  });

  it('says nothing of a failed import past the first page of imports', async () => {
    server.use(
      http.get('*/partner-imports', ({ request }) => {
        const page = pageAsked(request);
        // The newest import, first on the first page, has completed.
        return HttpResponse.json({
          items: [page === 1 ? partnerImportFixture : partnerImportFailedFixture],
          meta: { page, limit: 20, total: 21, totalPages: 2 },
        });
      }),
      http.get('*/partner-imports/:id', () => HttpResponse.json(partnerImportFailedFixture)),
    );
    const view = await renderPageSignedIn('?runsPage=2');

    expect(
      await screen.findByRole('heading', { name: 'Import DanhBa-bo-sung-2028.xlsx' }),
    ).toBeVisible();
    await waitFor(() => expect(view.queryClient.isFetching()).toBe(0));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('tells the uploader of their newest failed import, whichever page of imports is shown', async () => {
    server.use(
      http.get('*/partner-imports', ({ request }) => {
        const page = pageAsked(request);
        return HttpResponse.json({
          items: [page === 1 ? partnerImportFailedFixture : partnerImportFixture],
          meta: { page, limit: 20, total: 21, totalPages: 2 },
        });
      }),
    );
    renderPage('?runsPage=2');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Import DanhBa-bo-sung-2028.xlsx failed at row 3. Upload the file again',
    );
  });

  it('speaks Vietnamese: where a failed import stopped, and what happens to known codes', async () => {
    answerImports([partnerImportFailedFixture]);
    renderPage('', 'vi');

    expect(await screen.findByText('Dừng ở dòng 3 của 10')).toBeVisible();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Lượt nhập DanhBa-bo-sung-2028.xlsx thất bại ở dòng 3. Hãy tải lại tệp',
    );
    expect(
      screen.getByText(
        'Dòng có mã đã có trong danh bạ sẽ bị bỏ qua, không cập nhật. Muốn sửa đối tác đã có thì sửa ở trang chi tiết',
      ),
    ).toBeVisible();
  });
});

describe('ImportPartnersPage, choosing for a row', () => {
  it('counts 0 on the tab once no row awaits a choice (S3)', async () => {
    answerPendingRows([]);
    renderPage();

    expect(await screen.findByRole('tab', { name: 'Awaiting choice · 0' })).toBeVisible();
  });

  it('switches parts of the page on a phone with its select', async () => {
    renderPage();

    await selectOption('Parts of the import page', 'Awaiting choice · 1');

    expect(await findCard()).toBeVisible();
  });

  describe('while an import runs', () => {
    afterEach(() => {
      vi.useRealTimers();
    });

    it('reads the rows awaiting a choice again once it stops, though their tab is shown', async () => {
      vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
      let listReads = 0;
      server.use(
        http.get('*/partner-imports', ({ request }) => {
          // No import has rows waiting yet: the filter of the tab lists none, so watches none.
          if (new URL(request.url).searchParams.get('hasPending') === 'true') {
            return HttpResponse.json({
              items: [],
              meta: { page: 1, limit: 100, total: 0, totalPages: 1 },
            });
          }
          listReads += 1;
          const status =
            listReads > 1 ? EPartnerImportStatus.Completed : EPartnerImportStatus.Processing;
          return HttpResponse.json({
            items: [{ ...partnerImportFixture, status }],
            meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
          });
        }),
        http.get('*/partner-import-rows/pending', () =>
          HttpResponse.json(
            listReads > 1
              ? partnerImportPendingRowPageFixture
              : { items: [], meta: { page: 1, limit: 10, total: 0, totalPages: 1 } },
          ),
        ),
      );
      const view = renderPage('?tab=pending');
      expect(await screen.findByRole('tab', { name: 'Awaiting choice · 0' })).toBeVisible();
      // The running import is in the cache, so the page reads the imports again on a timer.
      await waitFor(() => {
        expect(listReads).toBe(1);
        expect(view.queryClient.isFetching()).toBe(0);
      });

      act(() => {
        vi.advanceTimersByTime(PARTNER_IMPORT_POLL_MS);
      });

      expect(await screen.findByRole('tab', { name: 'Awaiting choice · 1' })).toBeVisible();
    });

    it('reads the count again once an import of the first page stops, while the second page is shown', async () => {
      vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
      const running = {
        ...runningImport('pi-9', 'DanhBa-moi.xlsx'),
        status: EPartnerImportStatus.Processing,
      };
      let isStopped = false;
      const pagesAsked: number[] = [];
      server.use(
        http.get('*/partner-imports', ({ request }) => {
          const page = pageAsked(request);
          pagesAsked.push(page);
          const newest = isStopped
            ? { ...running, status: EPartnerImportStatus.Completed }
            : running;
          return HttpResponse.json({
            items: page === 1 ? [newest] : [partnerImportFixture],
            meta: { page, limit: 20, total: 21, totalPages: 2 },
          });
        }),
        http.get('*/partner-imports/:id', () => HttpResponse.json(partnerImportFixture)),
        http.get('*/partner-import-rows/pending', () =>
          HttpResponse.json(isStopped ? partnerImportPendingRowPageFixture : NO_PENDING_ROWS),
        ),
      );
      const view = renderPage('?runsPage=2');
      expect(
        await screen.findByRole('heading', { name: 'Import DanhBaDoiTac-MISA.xlsx' }),
      ).toBeVisible();
      expect(await screen.findByRole('tab', { name: 'Awaiting choice · 0' })).toBeVisible();
      // Above the tabs the page watches the first page, where the running import is.
      await waitFor(() => expect(pagesAsked).toContain(1));

      await pollAfter(view.queryClient, () => {
        isStopped = true;
      });

      expect(await screen.findByRole('tab', { name: 'Awaiting choice · 1' })).toBeVisible();
    });
  });

  describe('the buttons of a row', () => {
    afterEach(() => {
      vi.unstubAllGlobals();
    });

    it.each([
      [375, ['Use this partner', 'No, add a new partner', 'Skip this row']],
      [768, ['Skip this row', 'No, add a new partner', 'Use this partner']],
    ])('come in the order they are shown, %ipx wide', async (width, names) => {
      stubViewportWidth(width);
      renderPage('?tab=pending');

      const buttons = within(await findCard()).getAllByRole('button', {
        name: /^(Use this partner|No, add a new partner|Skip this row)$/,
      });

      expect(buttons.map((button) => button.textContent)).toEqual(names);
    });
  });

  it.each(['Use this partner', 'No, add a new partner'])(
    'gives the focus to the rows left once "%s" took one of them away',
    async (name) => {
      recordChoices();
      renderPage('?tab=pending');

      await userEvent.click(within(await findCard()).getByRole('button', { name }));

      await waitFor(() =>
        expect(screen.getByRole('group', { name: 'Awaiting choice' })).toHaveFocus(),
      );
      expect(screen.queryByRole('region', { name: ROW_5 })).not.toBeInTheDocument();
    },
  );

  it('gives the focus to the rows left once the dialog that skipped one is closed', async () => {
    recordChoices();
    renderPage('?tab=pending');
    await userEvent.click(within(await findCard()).getByRole('button', { name: 'Skip this row' }));
    const dialog = within(await screen.findByRole('dialog'));
    await userEvent.type(dialog.getByLabelText('Reason'), 'Đã ngừng giao dịch');

    await userEvent.click(dialog.getByRole('button', { name: 'Skip this row' }));

    await waitFor(() =>
      expect(screen.getByRole('group', { name: 'Awaiting choice' })).toHaveFocus(),
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('gives the focus to the page before, once the last row of a page was decided', async () => {
    const [row] = partnerImportPendingRowPageFixture.items;
    if (!row) throw new Error('The fixtures hold a pending row');
    const rowsOf = (page: number) => (page === 1 ? [{ ...row, id: 'pir-1', rowNumber: 1 }] : []);
    let isDecided = false;
    server.use(
      http.get('*/partner-import-rows/pending', ({ request }) => {
        const page = pageAsked(request);
        const items = page === 2 && !isDecided ? [row] : rowsOf(page);
        const totalPages = isDecided ? 1 : 2;
        return HttpResponse.json({ items, meta: { page, limit: 10, total: 11, totalPages } });
      }),
      http.post('*/partner-import-rows/:id/resolve', () => {
        isDecided = true;
        return HttpResponse.json({
          ...partnerImportPendingRowFixture,
          ...decideAs({ action: EPartnerImportRowAction.CreateNew }, 'DT00131', NOTHING_MORE),
        });
      }),
    );
    renderPage('?tab=pending&pendingPage=2');

    await userEvent.click(
      within(await findCard()).getByRole('button', { name: 'No, add a new partner' }),
    );

    expect(await screen.findByRole('region', { name: /^Row 1, import/ })).toBeVisible();
    await waitFor(() =>
      expect(screen.getByRole('group', { name: 'Awaiting choice' })).toHaveFocus(),
    );
  });

  it.each([
    ['a partner added', {}, ADDED_FROM_ROW_5],
    ['a row that added none', ENDED_IN_ERROR, ROW_5_ENDED_IN_ERROR],
  ])(
    'tells %s though the user has moved to another list, and leaves the focus with them',
    async (_case, decided, sentence) => {
      const { promise, resolve } = Promise.withResolvers<undefined>();
      server.use(
        http.post('*/partner-import-rows/:id/resolve', async () => {
          await promise;
          answerPendingRows([]);
          return HttpResponse.json({
            ...partnerImportPendingRowFixture,
            ...decideAs({ action: EPartnerImportRowAction.CreateNew }, 'DT00131', NOTHING_MORE),
            ...decided,
          });
        }),
      );
      renderPage('?tab=pending');
      await userEvent.click(
        within(await findCard()).getByRole('button', { name: 'No, add a new partner' }),
      );
      await selectOption('Source', 'Source: Sync');
      act(() => resolve(undefined));

      expect(await findToast(sentence)).toBeVisible();
      expect(await screen.findByText('No rows awaiting a choice')).toBeVisible();
      expect(screen.getByRole('combobox', { name: 'Source' })).toHaveFocus();
    },
  );

  it('keeps the skip dialog open, with the reason typed, when the row could not be skipped', async () => {
    server.use(
      http.post('*/partner-import-rows/:id/resolve', () =>
        HttpResponse.json({ message: 'Internal', requestId: 'req-skip' }, { status: 500 }),
      ),
    );
    renderPage('?tab=pending');

    await userEvent.click(within(await findCard()).getByRole('button', { name: 'Skip this row' }));
    const dialog = within(await screen.findByRole('dialog'));
    await userEvent.type(dialog.getByLabelText('Reason'), 'Đã ngừng giao dịch');
    await userEvent.click(dialog.getByRole('button', { name: 'Skip this row' }));

    expect(await dialog.findByRole('alert')).toHaveTextContent(composeUnexpected('req-skip'));
    expect(dialog.getByLabelText('Reason')).toHaveValue('Đã ngừng giao dịch');

    // The dialog refuses the next press itself: the failure of the one before is old news.
    await userEvent.clear(dialog.getByLabelText('Reason'));
    await userEvent.click(dialog.getByRole('button', { name: 'Skip this row' }));
    expect(await dialog.findByText('Reason is missing. Enter Reason')).toBeInTheDocument();
    expect(dialog.queryByText(composeUnexpected('req-skip'))).not.toBeInTheDocument();
  });

  it('gives the focus back to "Skip this row" once refused', async () => {
    server.use(http.post('*/partner-import-rows/:id/resolve', refuseLate));
    renderPage('?tab=pending');
    await userEvent.click(within(await findCard()).getByRole('button', { name: 'Skip this row' }));
    const dialog = within(await screen.findByRole('dialog'));
    await userEvent.type(dialog.getByLabelText('Reason'), 'Đã ngừng giao dịch');
    const skip = dialog.getByRole('button', { name: 'Skip this row' });

    await userEvent.click(skip);

    expect(await dialog.findByRole('alert')).toBeInTheDocument();
    await waitFor(() => expect(skip).toHaveFocus());
  });

  it.each(['Use this partner', 'No, add a new partner'])(
    'gives the focus back to "%s" of the row once refused',
    async (name) => {
      server.use(http.post('*/partner-import-rows/:id/resolve', refuseLate));
      renderPage('?tab=pending');
      const card = within(await findCard());

      await userEvent.click(card.getByRole('button', { name }));

      expect(await card.findByRole('alert')).toBeInTheDocument();
      await waitFor(() => expect(card.getByRole('button', { name })).toHaveFocus());
    },
  );

  it.each([
    [
      // A right taken away while the page was open.
      EApiErrorCode.PermissionDenied,
      403,
      'No, add a new partner',
      'You do not have permission to do this. Contact your administrator',
    ],
    [
      EApiErrorCode.PartnerMerged,
      409,
      'Use this partner',
      'The partner you chose was merged into another one. Check the suggestions and choose again',
    ],
    [
      // A partner deleted since the rows were read.
      EApiErrorCode.NotFound,
      404,
      'Use this partner',
      'The partner you chose is no longer in the directory. Choose another partner, add a new one or skip the row',
    ],
    [
      // Not found for another choice says nothing of the partner.
      EApiErrorCode.NotFound,
      404,
      'No, add a new partner',
      'Something went wrong. Please try again.',
    ],
  ])('says why the API refused the choice (%s)', async (code, status, button, text) => {
    server.use(
      http.post('*/partner-import-rows/:id/resolve', () => HttpResponse.json({ code }, { status })),
    );
    renderPage('?tab=pending');
    const card = within(await findCard());

    await userEvent.click(card.getByRole('button', { name: button }));

    expect(await card.findByRole('alert')).toHaveTextContent(text);
  });

  it('says no partner was created when the API, checking the row again, ends it in Error', async () => {
    server.use(
      http.post('*/partner-import-rows/:id/resolve', () => {
        answerPendingRows([]);
        return HttpResponse.json({
          ...partnerImportPendingRowFixture,
          ...NOTHING_MORE,
          ...ENDED_IN_ERROR,
        });
      }),
    );
    renderPage('?tab=pending');

    await userEvent.click(
      within(await findCard()).getByRole('button', { name: 'No, add a new partner' }),
    );

    // It stays above the cards, with its reason, and is not told in the corner of the screen.
    const told = await screen.findByText(ROW_5_ENDED_IN_ERROR);
    expect(screen.getByRole('main')).toContainElement(told);
    await waitFor(() => expect(told.closest('[role="status"]')).toHaveFocus());
    expect(screen.queryByText(/ added from row /)).not.toBeInTheDocument();
  });

  it('says in the skip dialog that the API refused the user (403)', async () => {
    server.use(
      http.post('*/partner-import-rows/:id/resolve', () =>
        HttpResponse.json({ code: EApiErrorCode.PermissionDenied }, { status: 403 }),
      ),
    );
    renderPage('?tab=pending');

    await userEvent.click(within(await findCard()).getByRole('button', { name: 'Skip this row' }));
    const dialog = within(await screen.findByRole('dialog'));
    await userEvent.type(dialog.getByLabelText('Reason'), 'Đã ngừng giao dịch');
    await userEvent.click(dialog.getByRole('button', { name: 'Skip this row' }));

    expect(await dialog.findByRole('alert')).toHaveTextContent(
      'You do not have permission to do this. Contact your administrator',
    );
  });

  it('opens the skip dialog without the reason the choice before it was refused', async () => {
    server.use(
      http.post('*/partner-import-rows/:id/resolve', () =>
        HttpResponse.json({ code: EApiErrorCode.PermissionDenied }, { status: 403 }),
      ),
    );
    renderPage('?tab=pending');
    const card = within(await findCard());
    await userEvent.click(card.getByRole('button', { name: 'No, add a new partner' }));
    await card.findByRole('alert');

    await userEvent.click(card.getByRole('button', { name: 'Skip this row' }));

    expect(within(await screen.findByRole('dialog')).queryByRole('alert')).not.toBeInTheDocument();
  });

  it('drops the reason a choice was refused once another source is picked', async () => {
    server.use(
      http.post('*/partner-import-rows/:id/resolve', () =>
        HttpResponse.json({ code: EApiErrorCode.PermissionDenied }, { status: 403 }),
      ),
      http.get('*/partner-import-rows/pending', ({ request }) =>
        HttpResponse.json(
          new URL(request.url).searchParams.get('source') === EPartnerImportSource.Sync
            ? { items: [], meta: { page: 1, limit: 10, total: 0, totalPages: 1 } }
            : partnerImportPendingRowPageFixture,
        ),
      ),
    );
    renderPage('?tab=pending');
    const card = within(await findCard());
    await userEvent.click(card.getByRole('button', { name: 'No, add a new partner' }));
    await card.findByRole('alert');

    await selectOption('Source', 'Source: Sync');

    expect(await screen.findByText('No rows awaiting a choice')).toBeVisible();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Source' })).toHaveFocus();
  });

  it('asks to use the partner again when it stopped being used after the page loaded', async () => {
    beSignedInWith(EPermissionAction.Create, EPermissionAction.Delete);
    server.use(
      http.post('*/partner-import-rows/:id/resolve', () =>
        HttpResponse.json({ code: EApiErrorCode.PartnerInactive }, { status: 409 }),
      ),
    );
    await renderPageSignedIn('?tab=pending');

    await userEvent.click(
      within(await findCard()).getByRole('button', { name: 'Use this partner' }),
    );

    expect(await screen.findByRole('dialog')).toHaveTextContent(
      'Partner DT00125 is inactive. Use it again?',
    );
  });

  it('uses the second partner suggested once it is picked', async () => {
    answerSecondSuggestion();
    const bodies = recordChoices('DT00140');
    renderPage('?tab=pending');
    const card = within(await findCard());

    const [radio] = card.getAllByRole('radio', { name: 'Select DT00140' });
    if (!radio) throw new Error('The card offers the second partner');
    await userEvent.click(radio);
    await userEvent.click(card.getByRole('button', { name: 'Use this partner' }));

    await waitFor(() =>
      expect(bodies).toEqual([
        { action: EPartnerImportRowAction.UseExisting, partnerId: 'pt-140' },
      ]),
    );
  });

  it('uses the partner picked on its phone card', async () => {
    answerSecondSuggestion();
    const bodies = recordChoices('DT00140');
    renderPage('?tab=pending');
    const card = within(await findCard());

    // The grid comes first, the phone cards second; CSS shows one of them.
    const [, cardRadio] = card.getAllByRole('radio', { name: 'Select DT00140' });
    if (!cardRadio) throw new Error('The phone card offers the second partner');
    await userEvent.click(cardRadio);
    expect(cardRadio).toBeChecked();
    await userEvent.click(card.getByRole('button', { name: 'Use this partner' }));

    await waitFor(() =>
      expect(bodies).toEqual([
        { action: EPartnerImportRowAction.UseExisting, partnerId: 'pt-140' },
      ]),
    );
  });

  describe('when the partner picked is merged or deleted elsewhere', () => {
    const NOT_FOUND_TEXT =
      'The partner you chose is no longer in the directory. Choose another partner, add a new one or skip the row';

    /** Picks DT00140 on the card of row 5 and presses "Dùng đối tác này". */
    const useMinhAnPhat = async () => {
      const card = within(await findCard());
      const [radio] = card.getAllByRole('radio', { name: 'Select DT00140' });
      if (!radio) throw new Error('The card offers DT00140');
      await userEvent.click(radio);
      await userEvent.click(card.getByRole('button', { name: 'Use this partner' }));
      return card;
    };

    it('follows the partner picked to the one it was merged into', async () => {
      answerSecondSuggestion();
      server.use(
        http.post('*/partner-import-rows/:id/resolve', () => {
          // The list read again shows the partner kept, matched through the one merged.
          answerRow5Suggesting(
            suggestionWith({}),
            suggestionWith(
              { id: 'pt-150', code: 'DT00150', name: 'Minh An Phát Group' },
              { id: MINH_AN_PHAT.id, code: MINH_AN_PHAT.code, name: MINH_AN_PHAT.name },
            ),
          );
          return HttpResponse.json({ code: EApiErrorCode.PartnerMerged }, { status: 409 });
        }),
      );
      renderPage('?tab=pending');

      const card = await useMinhAnPhat();

      expect(await card.findByRole('alert')).toHaveTextContent(
        'The partner you chose was merged into another one. Check the suggestions and choose again',
      );
      const [kept] = await card.findAllByRole('radio', { name: 'Select DT00150' });
      expect(kept).toBeChecked();
      expect(card.getByText('Is it DT00150 Minh An Phát Group?')).toBeVisible();
      const bodies = recordChoices('DT00150');
      await userEvent.click(card.getByRole('button', { name: 'Use this partner' }));
      await waitFor(() =>
        expect(bodies).toEqual([
          { action: EPartnerImportRowAction.UseExisting, partnerId: 'pt-150' },
        ]),
      );
    });

    it('leaves no partner picked once the one picked is deleted, until the user picks again', async () => {
      answerSecondSuggestion();
      server.use(
        http.post('*/partner-import-rows/:id/resolve', () => {
          answerRow5Suggesting(suggestionWith({}));
          return HttpResponse.json({ code: EApiErrorCode.NotFound }, { status: 404 });
        }),
      );
      renderPage('?tab=pending');

      const card = await useMinhAnPhat();

      expect(await card.findByRole('alert')).toHaveTextContent(NOT_FOUND_TEXT);
      await waitFor(() =>
        expect(card.queryAllByRole('radio', { name: 'Select DT00140' })).toHaveLength(0),
      );
      card.getAllByRole('radio').forEach((option) => expect(option).not.toBeChecked());
      expect(card.getByRole('button', { name: 'Use this partner' })).toBeDisabled();
      expect(card.queryByText(/^Is it /)).not.toBeInTheDocument();
      const bodies = recordChoices('DT00125');
      const [first] = card.getAllByRole('radio', { name: 'Select DT00125' });
      if (!first) throw new Error('The card still offers DT00125');
      await userEvent.click(first);
      await userEvent.click(card.getByRole('button', { name: 'Use this partner' }));
      await waitFor(() =>
        expect(bodies).toEqual([
          { action: EPartnerImportRowAction.UseExisting, partnerId: 'pt-125' },
        ]),
      );
    });

    it('says so when the partner shown picked is deleted while the card is open', async () => {
      answerSecondSuggestion();
      const view = renderPage('?tab=pending');
      const card = within(await findCard());
      expect(card.getByText(/^Is it DT00125 /)).toBeVisible();

      // DT00125, the first partner shown, is deleted elsewhere; the list is read again.
      answerRow5Suggesting(suggestionWith(MINH_AN_PHAT));
      await act(async () => {
        await view.queryClient.invalidateQueries();
      });

      expect(await card.findByRole('alert')).toHaveTextContent(NOT_FOUND_TEXT);
      card.getAllByRole('radio').forEach((option) => expect(option).not.toBeChecked());
      expect(card.getByRole('button', { name: 'Use this partner' })).toBeDisabled();
    });
  });

  it('sends nothing when the question before creating a partner is cancelled', async () => {
    answerPendingRows([pendingRowWith({ isInternal: true })]);
    const bodies = recordChoices();
    renderPage('?tab=pending');

    await userEvent.click(
      within(await findCard()).getByRole('button', { name: 'No, add a new partner' }),
    );
    await userEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', {
        name: 'Back to the duplicate partners',
      }),
    );

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(bodies).toEqual([]);
  });

  it('asks for the rows of one source and one import', async () => {
    const asked: string[] = [];
    server.use(
      http.get('*/partner-import-rows/pending', ({ request }) => {
        const params = new URL(request.url).searchParams;
        if (params.get('limit') !== '1') {
          asked.push(`${params.get('source')}|${params.get('importId')}`);
        }
        return HttpResponse.json(partnerImportPendingRowPageFixture);
      }),
    );
    renderPage('?tab=pending');
    await findCard();

    await selectOption('Source', 'Source: Excel');
    await selectOption('Import', 'Import: DanhBaDoiTac-MISA.xlsx · 05/01/2027 09:00');

    await waitFor(() => expect(asked).toContain(`EXCEL|${partnerImportFixture.id}`));
    expect(asked).toContain('EXCEL|null');
  });

  it('offers in its filter the imports with rows awaiting a choice, old ones too', async () => {
    const old = {
      ...partnerImportFixture,
      id: 'pi-0',
      fileName: 'DanhBa-cu.xlsx',
      pendingCount: 2,
    };
    server.use(
      http.get('*/partner-imports', ({ request }) => {
        const hasPending = new URL(request.url).searchParams.get('hasPending') === 'true';
        const items = hasPending ? [partnerImportFixture, old] : [partnerImportFixture];
        return HttpResponse.json({
          items,
          meta: { page: 1, limit: 100, total: items.length, totalPages: 1 },
        });
      }),
    );
    renderPage('?tab=pending');
    await findCard();

    await userEvent.click(screen.getByRole('combobox', { name: 'Import' }));

    expect(
      await screen.findByRole('option', { name: 'Import: DanhBa-cu.xlsx · 05/01/2027 09:00' }),
    ).toBeVisible();
  });

  it('keeps the import picked in its filter, though older than the imports listed', async () => {
    const older = { ...partnerImportFixture, id: 'pi-0', fileName: 'DanhBa-cu.xlsx' };
    server.use(http.get('*/partner-imports/:id', () => HttpResponse.json(older)));
    renderPage('?tab=pending&pendingRun=pi-0');

    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: 'Import' })).toHaveTextContent(
        'Import: DanhBa-cu.xlsx · 05/01/2027 09:00',
      ),
    );
  });

  it('goes back to the last page of rows awaiting a choice when the one asked for is past it', async () => {
    const pages: number[] = [];
    server.use(
      http.get('*/partner-import-rows/pending', ({ request }) => {
        const page = pageAsked(request);
        pages.push(page);
        return HttpResponse.json(
          page === 2
            ? { items: [], meta: { page: 2, limit: 10, total: 1, totalPages: 1 } }
            : partnerImportPendingRowPageFixture,
        );
      }),
    );
    renderPage('?tab=pending&pendingPage=2');

    expect(await findCard()).toBeVisible();
    expect(pages).toContain(2);
  });
});
