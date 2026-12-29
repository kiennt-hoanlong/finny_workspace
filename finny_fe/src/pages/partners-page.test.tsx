import { EApiErrorCode, EPermissionAction } from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';

import { RequireAuth } from '@/features/auth';
import {
  fin03Cells,
  hoanLongFixture,
  partnerExportRowFixture,
  renderWithProviders,
  server,
  signInWith,
  stubModalDialogs,
} from '@/test-utils';

import { PartnersPage } from './partners-page';

import type { Sheet } from 'write-excel-file/browser';

// The writer is a stand-in here: features/partner/workbook.test.ts runs the real one.
const writer = vi.hoisted(() => {
  const toFile = vi.fn<(fileName: string) => Promise<void>>(() => Promise.resolve());
  const writeXlsxFile = vi.fn<(sheets: Sheet<Blob>[]) => { toFile: typeof toFile }>(() => ({
    toFile,
  }));
  return { toFile, writeXlsxFile };
});

vi.mock('write-excel-file/browser', () => ({ default: writer.writeXlsxFile }));

const EXPORT = 'Export to Excel';

/** The list under the guard of the router: the page shows once the session, and the cells, are read. */
const renderPage = (searchParams = '') =>
  renderWithProviders(
    <Routes>
      <Route element={<RequireAuth />}>
        <Route element={<PartnersPage />} path="catalogs/partners" />
      </Route>
    </Routes>,
    { route: '/catalogs/partners', searchParams },
  );

/** Answers "Xuất ra Excel" with `answer`, keeping the query string of each request. */
const answerExport = (
  answer: () => Response | Promise<Response> = () => HttpResponse.json([partnerExportRowFixture]),
): URLSearchParams[] => {
  const queries: URLSearchParams[] = [];
  server.use(
    http.post('*/partners/export', ({ request }) => {
      queries.push(new URL(request.url).searchParams);
      return answer();
    }),
  );
  return queries;
};

const menuItemNames = (): (string | null)[] =>
  screen.getAllByRole('menuitem').map((item) => item.textContent);

describe('PartnersPage without a connection', () => {
  it('US-01 R35 (FIN-02): says so, and "Reload" reads the partners again', async () => {
    signInWith(fin03Cells());
    server.use(http.get('*/partners', () => HttpResponse.error(), { once: true }));
    renderPage();

    expect(
      await screen.findByText('Could not connect to Finny. Check the network, then press Reload'),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Reload' }));

    expect(await screen.findByRole('table')).toBeInTheDocument();
  });
});

describe('PartnersPage, "Xuất ra Excel"', () => {
  beforeEach(() => {
    signInWith(fin03Cells(EPermissionAction.Export));
  });

  afterEach(() => {
    vi.clearAllMocks();
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it('exports what the list shows, every page of it: the filters, never the page', async () => {
    const queries = answerExport();
    renderPage('?status=all&role=supplier&createdFrom=2027-01-01&createdTo=2027-01-31&page=3');

    await userEvent.click(await screen.findByRole('button', { name: EXPORT }));

    await waitFor(() => expect(writer.toFile).toHaveBeenCalledTimes(1));
    expect(queries.map((query) => Object.fromEntries(query))).toEqual([
      { isSupplier: 'true', createdFrom: '2027-01-01', createdTo: '2027-01-31' },
    ]);
  });

  it('saves the file of the day, a row per partner', async () => {
    // 01:00 on 5 February in Vietnam, the time of the books: still 4 February in UTC, the time
    // zone the test gives the computer.
    vi.stubEnv('TZ', 'UTC');
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-02-04T18:00:00Z') });
    answerExport();
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: EXPORT }));

    await waitFor(() =>
      expect(writer.toFile).toHaveBeenCalledWith('Partner-directory-MISA-2027-02-05.xlsx'),
    );
    const [sheets] = writer.writeXlsxFile.mock.calls[0] ?? [];
    expect(sheets?.map(({ sheet, data }) => [sheet, data.length])).toEqual([['Partners', 2]]);
    expect(sheets?.[0]?.data[1]?.[1]).toBe(partnerExportRowFixture.name);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('reads "Exporting…" and takes no click until the file is made', async () => {
    let answer: () => void = () => undefined;
    const answered = new Promise<void>((resolve) => {
      answer = resolve;
    });
    answerExport(async () => {
      await answered;
      return HttpResponse.json([partnerExportRowFixture]);
    });
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: EXPORT }));

    expect(await screen.findByRole('button', { name: 'Exporting…' })).toBeDisabled();
    answer();
    expect(await screen.findByRole('button', { name: EXPORT })).toBeEnabled();
    expect(writer.toFile).toHaveBeenCalledTimes(1);
  });

  it('runs from the "…" menu of a phone too, right before the import', async () => {
    signInWith(fin03Cells(EPermissionAction.Export, EPermissionAction.Create));
    const queries = answerExport();
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'More actions' }));
    expect(menuItemNames()).toEqual([
      expect.stringMatching(/^Merge suggestions/),
      EXPORT,
      expect.stringMatching(/^Import from Excel/),
    ]);
    await userEvent.click(screen.getByRole('menuitem', { name: EXPORT }));

    await waitFor(() => expect(writer.toFile).toHaveBeenCalledTimes(1));
    expect(queries).toHaveLength(1);
  });

  it('says "Exporting…" until the file is saved when it runs from the "…" menu, which closes', async () => {
    let save: () => void = () => undefined;
    writer.toFile.mockReturnValueOnce(
      new Promise<void>((resolve) => {
        save = resolve;
      }),
    );
    answerExport();
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'More actions' }));
    await userEvent.click(screen.getByRole('menuitem', { name: EXPORT }));

    await waitFor(() => expect(writer.toFile).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Exporting…');
    save();
    await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument());
  });

  it.each([
    [
      'more partners than a file holds',
      EApiErrorCode.PartnerExportTooLarge,
      422,
      'More than 20.000 partners match the filters. Narrow them, for example by Created, then export again',
    ],
    [
      'a refusal',
      EApiErrorCode.PermissionDenied,
      403,
      'You do not have permission to do this. Contact your administrator',
    ],
  ])('says why no file came after %s', async (_answer, code, status, text) => {
    answerExport(() => HttpResponse.json({ code }, { status }));
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: EXPORT }));

    expect(await screen.findByRole('alert')).toHaveTextContent(text);
    expect(writer.writeXlsxFile).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: EXPORT })).toBeEnabled();
  });

  it('gives the code to look an unexpected failure up by (MSG-CHUNG-33)', async () => {
    answerExport(() => HttpResponse.json({ requestId: 'req-export' }, { status: 500 }));
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: EXPORT }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The system ran into an error, reference code req-export. Please try again or send this ' +
        'code to an administrator',
    );
  });

  it('says so when the file could not be written, and sends nothing again by itself', async () => {
    const queries = answerExport();
    writer.toFile.mockRejectedValueOnce(new Error('No space left on the device'));
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: EXPORT }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The file could not be created. Try again',
    );
    expect(queries).toHaveLength(1);

    await userEvent.click(screen.getByRole('button', { name: EXPORT }));

    await waitFor(() => expect(writer.toFile).toHaveBeenCalledTimes(2));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(queries).toHaveLength(2);
  });
});

describe('PartnersPage, the buttons of the title row for the cells of the user', () => {
  it('offers "Xuất ra Excel" and "Thêm đối tác" to a user who may export and create', async () => {
    signInWith(fin03Cells(EPermissionAction.Export, EPermissionAction.Create));
    renderPage();

    expect(await screen.findByRole('button', { name: EXPORT })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Add partner' })).toHaveAttribute(
      'href',
      '/catalogs/partners/new',
    );
  });

  it('leaves "Xuất ra Excel" out, the button and the menu item, without Export', async () => {
    signInWith(fin03Cells(EPermissionAction.Create));
    renderPage();

    expect(await screen.findByRole('link', { name: 'Add partner' })).toBeVisible();
    expect(screen.queryByRole('button', { name: EXPORT })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'More actions' }));
    expect(menuItemNames()).not.toContain(EXPORT);
    expect(screen.getByRole('menuitem', { name: /^Import from Excel/ })).toBeVisible();
  });

  it('leaves "Thêm đối tác" out without Create', async () => {
    signInWith(fin03Cells(EPermissionAction.Export));
    renderPage();

    expect(await screen.findByRole('button', { name: EXPORT })).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Add partner' })).not.toBeInTheDocument();
  });

  it('leaves both out while the working company is inactive', async () => {
    signInWith(fin03Cells(EPermissionAction.Export, EPermissionAction.Create), {
      ...hoanLongFixture,
      isActive: false,
    });
    renderPage();

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Partner directory' }),
    ).toBeVisible();
    expect(screen.queryByRole('button', { name: EXPORT })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Add partner' })).not.toBeInTheDocument();
    // The phone's "…" menu keeps only what a user who may view the partners sees.
    await userEvent.click(screen.getByRole('button', { name: 'More actions' }));
    expect(menuItemNames()).toEqual([expect.stringMatching(/^Merge suggestions/)]);
  });

  it('puts "Xuất ra Excel" in the "…" menu of a user who may only export', async () => {
    signInWith(fin03Cells(EPermissionAction.Export));
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'More actions' }));
    expect(menuItemNames()).toEqual([expect.stringMatching(/^Merge suggestions/), EXPORT]);
  });
});

describe('PartnersPage, "Nhóm đối tác" (QT-35 b)', () => {
  const GROUPS = 'Partner groups';

  beforeAll(stubModalDialogs);

  it('opens the groups from the title row, for a user who may update partners', async () => {
    signInWith(fin03Cells(EPermissionAction.Update));
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: GROUPS }));
    const dialog = screen.getByRole('dialog', { name: GROUPS });
    expect(await within(dialog).findByRole('row', { name: /^VPP/ })).toBeVisible();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Close' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('opens them from the "…" menu of a phone too', async () => {
    signInWith(fin03Cells(EPermissionAction.Update));
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'More actions' }));
    await userEvent.click(screen.getByRole('menuitem', { name: GROUPS }));

    expect(await screen.findByRole('dialog', { name: GROUPS })).toBeVisible();
  });

  it.each([
    { who: 'may not update partners', actions: [EPermissionAction.Create], isActive: true },
    { who: 'works at an inactive company', actions: [EPermissionAction.Update], isActive: false },
  ])('leaves the button and the menu item out for a user who $who', async (user) => {
    signInWith(fin03Cells(...user.actions), { ...hoanLongFixture, isActive: user.isActive });
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'More actions' }));

    expect(screen.queryByRole('button', { name: GROUPS })).not.toBeInTheDocument();
    expect(menuItemNames()).not.toContain(GROUPS);
  });
});

describe('PartnersPage, the way to the Excel import (QT-19 c)', () => {
  const findTitle = () => screen.findByRole('heading', { level: 1, name: 'Partner directory' });

  it('offers the import to whoever may create partners, with the rows awaiting a choice', async () => {
    signInWith(fin03Cells(EPermissionAction.Create));
    renderPage();

    expect(
      await screen.findByRole('link', { name: 'Import from Excel (1 row awaiting a choice)' }),
    ).toHaveAttribute('href', '/catalogs/partners/import');
    expect(screen.getByRole('button', { name: 'More actions' })).toBeVisible();
  });

  it.each([
    { who: 'a user who may only view partners', actions: [], isCompanyActive: true },
    {
      who: 'a user whose working company is inactive',
      actions: [EPermissionAction.Create],
      isCompanyActive: false,
    },
  ])('shows $who the merge suggestions, not the import: title row and "…" menu', async (user) => {
    signInWith(fin03Cells(...user.actions), { ...hoanLongFixture, isActive: user.isCompanyActive });
    renderPage();

    expect(await findTitle()).toBeVisible();
    expect(screen.queryByRole('link', { name: /^Import from Excel/ })).not.toBeInTheDocument();
    expect(await screen.findByRole('link', { name: /^Merge suggestions/ })).toHaveAttribute(
      'href',
      '/catalogs/partners/merge-suggestions',
    );
    await userEvent.click(await screen.findByRole('button', { name: 'More actions' }));
    expect(await screen.findByRole('menuitem', { name: /^Merge suggestions/ })).toBeVisible();
    expect(screen.queryByRole('menuitem', { name: /^Import from Excel/ })).not.toBeInTheDocument();
  });
});
