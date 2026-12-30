import { Profiler, useState } from 'react';

import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EPartnerImportRowResult,
  EPartnerImportSource,
  EPartnerImportStatus,
  EPermissionAction,
} from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import writeXlsxFile from 'write-excel-file/browser';

import { authKeys } from '@/features/auth';
import {
  partnerImportFailedFixture,
  partnerImportFixture,
  partnerImportPendingRowFixture,
  partnerImportPendingRowPageFixture,
  renderWithProviders,
  server,
  sessionUserFixture,
} from '@/test-utils';

import { PartnerImportTabs } from './partner-import-tabs';

import type { IPartnerImport } from '@finny/shared';

const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** A file whose reading waits for `finishReading`, as a large file takes a while to read. */
const holdReading = async (rows: string[][], name: string) => {
  const file = new File([await writeXlsxFile(rows).toBlob()], name, { type: XLSX_TYPE });
  const bytes = await file.arrayBuffer();
  let finishReading = () => {};
  Object.defineProperty(file, 'arrayBuffer', {
    value: () =>
      new Promise<ArrayBuffer>((resolve) => {
        finishReading = () => {
          resolve(bytes);
        };
      }),
  });
  return { file, finishReading: () => finishReading() };
};

const renderTabs = (searchParams = '') =>
  renderWithProviders(
    <PartnerImportTabs loading={<p>Loading</p>} renderError={() => <p>Failed</p>} />,
    { hasUrlMemory: true, searchParams },
  );

/** An answer that waits for `release`, as over a slow network. */
const holdAnswer = () => {
  let release = () => {};
  const released = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { released, release: () => release() };
};

const pageAsked = (request: Request): number =>
  Number(new URL(request.url).searchParams.get('page'));

const olderImport = (id: string, fileName: string, createdAt: string): IPartnerImport => ({
  ...partnerImportFixture,
  id,
  fileName,
  createdAt,
});

/** The imports, page by page; the detail of each is read from them. Gives the pages asked for. */
const answerImportPages = (
  pages: Record<number, IPartnerImport[]>,
  held?: { page: number; released: Promise<void> },
): number[] => {
  const all = Object.values(pages).flat();
  const asked: number[] = [];
  server.use(
    http.get('*/partner-imports', async ({ request }) => {
      const page = pageAsked(request);
      asked.push(page);
      if (page === held?.page) await held.released;
      return HttpResponse.json({
        items: pages[page] ?? [],
        meta: { page, limit: 20, total: 41, totalPages: Object.keys(pages).length },
      });
    }),
    http.get('*/partner-imports/:id', ({ params }) =>
      HttpResponse.json(all.find(({ id }) => id === params.id)),
    ),
  );
  return asked;
};

/** The newest import, as the API says it is from now on: running at first, failed later. */
const answerNewest = (newest: { current: IPartnerImport }): void => {
  server.use(
    http.get('*/partner-imports', () =>
      HttpResponse.json({
        items: [newest.current],
        meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
      }),
    ),
    http.get('*/partner-imports/:id', () => HttpResponse.json(newest.current)),
  );
};

const runningImport: IPartnerImport = {
  ...partnerImportFailedFixture,
  status: EPartnerImportStatus.Processing,
};

const importPager = () => screen.getByRole('navigation', { name: 'Pages of the import list' });

/** The list of imports, which keeps its node from page to page. */
const importList = async () => screen.findByRole('region', { name: 'Imports' });

/** The region a screen reader hears the import shown under the list from. */
const importStatus = async () => screen.findByText(/^Import .+: /, { selector: '[role="status"]' });

const goToTab = async (name: RegExp) => {
  await userEvent.click(screen.getByRole('tab', { name }));
};

/** Is the element out of reach, as the content of a page left while the next one is read? */
const isInert = (element: HTMLElement): boolean => element.closest('[inert]') !== null;

const CARD_ROW_5 = 'Row 5, import DanhBaDoiTac-MISA.xlsx (Excel, 05/01/2027 09:00)';

/**
 * The rows awaiting a choice, ten a page on three pages: row 5 on the first, row 6 on the second.
 * The second page is not the last, so "Next page" stays on.
 */
const answerPendingPages = (held?: Promise<void>): void => {
  server.use(
    http.get('*/partner-import-rows/pending', async ({ request }) => {
      const page = pageAsked(request);
      if (page === 2 && held) await held;
      const items = partnerImportPendingRowPageFixture.items.map((row) =>
        page === 1 ? row : { ...row, id: 'pr-6', rowNumber: 6 },
      );
      return HttpResponse.json({ items, meta: { page, limit: 10, total: 21, totalPages: 3 } });
    }),
  );
};

/** The page of imports, taken off and put back, as when the user leaves it and comes back. */
const TabsLeftAndBack = () => {
  const [isShown, setIsShown] = useState(true);

  return (
    <>
      <button onClick={() => setIsShown((shown) => !shown)} type="button">
        Leave or come back
      </button>
      {isShown ? (
        <PartnerImportTabs loading={<p>Loading</p>} renderError={() => <p>Failed</p>} />
      ) : null}
    </>
  );
};

// The page is for whoever may create partners (UC 4.6): the upload and the choices are theirs.
beforeEach(() => {
  const permissions = [EPermissionAction.View, EPermissionAction.Create].map((action) =>
    composePermissionCode(EAuditModule.Fin03, action),
  );
  server.use(
    http.get('*/api/backend/auth/me', () =>
      HttpResponse.json({ ...sessionUserFixture, permissions }),
    ),
  );
});

describe('PartnerImportTabs', () => {
  it('keeps "Upload" busy after the other tab, then says why the file was refused', async () => {
    const bodies: unknown[] = [];
    server.use(
      http.post('*/partner-imports', async ({ request }) => {
        bodies.push(await request.json());
        return HttpResponse.json({ code: 'INTERNAL' }, { status: 500 });
      }),
    );
    renderTabs();
    const { file, finishReading } = await holdReading([['Mã', 'Tên']], 'DanhBa.xlsx');
    await userEvent.upload(await screen.findByLabelText('Excel file made from the template'), file);
    await userEvent.click(screen.getByRole('button', { name: 'Upload' }));

    await goToTab(/^Awaiting choice/);
    await goToTab(/^Imports/);

    expect(screen.getByRole('button', { name: 'Uploading…' })).toBeDisabled();
    finishReading();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The file does not match the template. Download the template and try again',
    );
    expect(bodies).toEqual([]);
  });

  it('keeps the file chosen after the other tab', async () => {
    renderTabs();
    await userEvent.upload(
      await screen.findByLabelText('Excel file made from the template'),
      new File(['x'], 'DanhBa.xlsx', { type: XLSX_TYPE }),
    );

    await goToTab(/^Awaiting choice/);
    expect(screen.queryByText('DanhBa.xlsx')).not.toBeInTheDocument();
    await goToTab(/^Imports/);

    expect(screen.getByText('DanhBa.xlsx')).toBeVisible();
  });

  it('shows an import picked at once from the list, and reads its result out', async () => {
    let answerDetail = () => {};
    const isAnswered = new Promise<void>((resolve) => {
      answerDetail = resolve;
    });
    server.use(
      http.get('*/partner-imports', () =>
        HttpResponse.json({
          items: [partnerImportFixture, partnerImportFailedFixture],
          meta: { page: 1, limit: 20, total: 2, totalPages: 1 },
        }),
      ),
      http.get('*/partner-imports/:id', async ({ params }) => {
        if (params.id !== partnerImportFailedFixture.id)
          return HttpResponse.json(partnerImportFixture);
        await isAnswered;
        return HttpResponse.json(partnerImportFailedFixture);
      }),
    );
    renderTabs();
    const status = await importStatus();
    expect(status).toHaveTextContent(/^Import DanhBaDoiTac-MISA\.xlsx: /);

    await userEvent.click(
      screen.getByRole('button', { name: /^Excel · DanhBa-bo-sung-2028\.xlsx/ }),
    );

    // Its own read has not come: the result shown is the one listed, in the same status region.
    expect(screen.getByRole('heading', { name: 'Import DanhBa-bo-sung-2028.xlsx' })).toBeVisible();
    expect(status).toBeInTheDocument();
    expect(status).toHaveTextContent(/^Import DanhBa-bo-sung-2028\.xlsx: /);
    answerDetail();
  });

  it('takes the focus to why the error file could not be made, wherever it shows', async () => {
    server.use(
      http.get('*/partner-imports/:id/error-rows', () =>
        HttpResponse.json({ message: 'Internal', requestId: 'req-rows' }, { status: 500 }),
      ),
    );
    renderTabs();

    await userEvent.click(
      await screen.findByRole('button', {
        name: 'Download error file of import DanhBaDoiTac-MISA.xlsx',
      }),
    );

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('The system ran into an error, reference code req-rows.');
    expect(alert.closest('[tabindex="-1"]')).toHaveFocus();
  });

  describe('while the next page is read', () => {
    const picked = olderImport('pi-0', 'DanhBa-thang-12.xlsx', '2027-01-04T02:00:00.000Z');
    const nextFirst = olderImport('pi-00', 'DanhBa-cu.xlsx', '2027-01-03T02:00:00.000Z');

    it('keeps the pager, and the focus on it, until the next page of imports comes', async () => {
      const answer = holdAnswer();
      answerImportPages(
        { 1: [partnerImportFixture], 2: [picked], 3: [nextFirst] },
        { page: 2, released: answer.released },
      );
      renderTabs();
      await screen.findByRole('button', { name: /^DanhBaDoiTac-MISA\.xlsx/ });
      const next = within(importPager()).getByRole('button', { name: 'Next page' });

      await userEvent.click(next);

      expect(next).toBeInTheDocument();
      expect(next).toHaveFocus();
      answer.release();
      expect(await screen.findByRole('button', { name: /^DanhBa-thang-12\.xlsx/ })).toBeVisible();
      expect(next).toHaveFocus();
    });

    it('shows no import of the page left: none of them was picked', async () => {
      const answer = holdAnswer();
      answerImportPages(
        { 1: [partnerImportFixture, picked], 2: [nextFirst] },
        { page: 2, released: answer.released },
      );
      renderTabs('?run=pi-0');
      expect(
        await screen.findByRole('region', { name: 'Import DanhBa-thang-12.xlsx' }),
      ).toBeVisible();

      await userEvent.click(within(importPager()).getByRole('button', { name: 'Next page' }));

      // The page left stays listed until the next one comes; its first import is not shown, nor
      // read out, in place of the one picked.
      await waitFor(() => {
        expect(
          screen.queryByRole('region', { name: 'Import DanhBa-thang-12.xlsx' }),
        ).not.toBeInTheDocument();
      });
      expect(
        screen.queryByRole('region', { name: 'Import DanhBaDoiTac-MISA.xlsx' }),
      ).not.toBeInTheDocument();
      answer.release();
      expect(await screen.findByRole('region', { name: 'Import DanhBa-cu.xlsx' })).toBeVisible();
    });

    it('says nothing of a failed import of the page left while the first page is read', async () => {
      // The first page is held from the start, as when the user pages back before it came.
      const answer = holdAnswer();
      answerImportPages(
        { 1: [partnerImportFixture], 2: [partnerImportFailedFixture] },
        { page: 1, released: answer.released },
      );
      const view = renderTabs('?runsPage=2');
      expect(
        await screen.findByRole('region', { name: 'Import DanhBa-bo-sung-2028.xlsx' }),
      ).toBeVisible();
      await waitFor(() => {
        expect(view.queryClient.getQueryState(authKeys.session)?.status).toBe('success');
      });

      await userEvent.click(within(importPager()).getByRole('button', { name: 'Previous page' }));

      // UC 4.6 3a names the newest import only: the failed one of the second page is not it.
      await waitFor(() => {
        expect(
          screen.queryByRole('region', { name: 'Import DanhBa-bo-sung-2028.xlsx' }),
        ).not.toBeInTheDocument();
      });
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      answer.release();
      expect(
        await screen.findByRole('region', { name: 'Import DanhBaDoiTac-MISA.xlsx' }),
      ).toBeVisible();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    it('goes back to the last page of rows awaiting a choice once, not again and again', async () => {
      const answer = holdAnswer();
      server.use(
        http.get('*/partner-import-rows/pending', async ({ request }) => {
          if (pageAsked(request) === 2) {
            return HttpResponse.json({
              items: [],
              meta: { page: 2, limit: 10, total: 1, totalPages: 1 },
            });
          }
          await answer.released;
          return HttpResponse.json(partnerImportPendingRowPageFixture);
        }),
      );
      let commits = 0;
      const view = renderWithProviders(
        <Profiler
          id="tabs"
          onRender={() => {
            commits += 1;
          }}
        >
          <PartnerImportTabs loading={<p>Loading</p>} renderError={() => <p>Failed</p>} />
        </Profiler>,
        { hasUrlMemory: true, searchParams: '?tab=pending&pendingPage=2' },
      );
      // Only the first page, held, is still read, and the URL has had time to take it.
      await waitFor(() => {
        expect(view.queryClient.isFetching()).toBe(1);
      });
      await new Promise((resolve) => {
        setTimeout(resolve, 150);
      });
      const settled = commits;

      // Nothing happens while it is held: the page left on screen does not send the user back.
      await new Promise((resolve) => {
        setTimeout(resolve, 200);
      });

      expect(commits - settled).toBe(0);
      answer.release();
      expect(
        await screen.findByRole('region', {
          name: 'Row 5, import DanhBaDoiTac-MISA.xlsx (Excel, 05/01/2027 09:00)',
        }),
      ).toBeVisible();
    });

    it('offers no import of the source left while the imports of the new one are read', async () => {
      const answer = holdAnswer();
      server.use(
        http.get('*/partner-imports', async ({ request }) => {
          if (new URL(request.url).searchParams.get('source') === 'SYNC') await answer.released;
          return HttpResponse.json({
            items: [partnerImportFixture],
            meta: { page: 1, limit: 100, total: 1, totalPages: 1 },
          });
        }),
      );
      renderTabs('?tab=pending');
      await userEvent.click(await screen.findByRole('combobox', { name: 'Import' }));
      expect(
        await screen.findByRole('option', { name: /^Import: DanhBaDoiTac-MISA\.xlsx/ }),
      ).toBeInTheDocument();
      await userEvent.keyboard('{Escape}');

      await userEvent.click(screen.getByRole('combobox', { name: 'Source' }));
      await userEvent.click(screen.getByRole('option', { name: 'Source: Sync' }));
      await userEvent.click(screen.getByRole('combobox', { name: 'Import' }));

      // The Excel import listed for "All" is not a Sync import: it is not offered meanwhile.
      expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
        'Import: All',
      ]);
      answer.release();
    });

    it('puts the imports of the page left out of reach until the next page comes', async () => {
      const answer = holdAnswer();
      answerImportPages(
        { 1: [partnerImportFixture], 2: [nextFirst] },
        { page: 2, released: answer.released },
      );
      renderTabs();
      const list = await importList();
      expect(isInert(within(list).getByRole('table'))).toBe(false);

      await userEvent.click(within(importPager()).getByRole('button', { name: 'Next page' }));

      // One picked there would be gone once the next page comes.
      await waitFor(() => {
        expect(isInert(within(list).getByRole('table'))).toBe(true);
      });
      expect(isInert(importPager())).toBe(false);
      answer.release();
      expect(await within(list).findByRole('button', { name: /^DanhBa-cu\.xlsx/ })).toBeVisible();
      expect(isInert(within(list).getByRole('table'))).toBe(false);
    });

    it('reads out the first import of the next page in the region it stayed in', async () => {
      const answer = holdAnswer();
      answerImportPages(
        { 1: [partnerImportFixture], 2: [nextFirst] },
        { page: 2, released: answer.released },
      );
      renderTabs();
      // The first import shown comes with the page: the region comes with it, not read out.
      expect(screen.queryByRole('status')).not.toBeInTheDocument();
      const status = await importStatus();

      await userEvent.click(within(importPager()).getByRole('button', { name: 'Next page' }));

      // No import of the page left is shown meanwhile, and none is spoken of.
      await waitFor(() => {
        expect(status).toBeEmptyDOMElement();
      });
      answer.release();
      await waitFor(() => {
        expect(status).toHaveTextContent(/^Import DanhBa-cu\.xlsx: /);
      });
      expect(status).toBeInTheDocument();
    });

    it('shows the imports loading while it goes back to their last page', async () => {
      const answer = holdAnswer();
      const asked = answerImportPages(
        { 1: [partnerImportFixture], 2: [nextFirst] },
        { page: 2, released: answer.released },
      );
      renderTabs('?runsPage=3');

      // Page 3 is past the last one: the last page, read in its place, loads meanwhile.
      await waitFor(() => {
        expect(asked).toContain(2);
      });
      expect(screen.getByText('Loading')).toBeVisible();
      answer.release();
      const list = await importList();
      expect(await within(list).findByRole('button', { name: /^DanhBa-cu\.xlsx/ })).toBeVisible();
      expect(screen.queryByText('Loading')).not.toBeInTheDocument();
    });

    it('puts the rows awaiting a choice of the page left out of reach', async () => {
      const answer = holdAnswer();
      answerPendingPages(answer.released);
      renderTabs('?tab=pending');
      const card = await screen.findByRole('region', { name: CARD_ROW_5 });
      expect(isInert(card)).toBe(false);

      await userEvent.click(
        within(screen.getByRole('navigation', { name: 'Pages' })).getByRole('button', {
          name: 'Next page',
        }),
      );

      // A dialog opened on its card would go with it once the next page comes.
      await waitFor(() => {
        expect(isInert(card)).toBe(true);
      });
      answer.release();
      expect(isInert(await screen.findByRole('region', { name: /^Row 6, / }))).toBe(false);
    });

    it('shows the rows awaiting a choice loading while it goes back to their last page', async () => {
      const answer = holdAnswer();
      const asked: number[] = [];
      server.use(
        http.get('*/partner-import-rows/pending', async ({ request }) => {
          const page = pageAsked(request);
          if (new URL(request.url).searchParams.get('limit') === '10') asked.push(page);
          if (page === 2) {
            return HttpResponse.json({
              items: [],
              meta: { page: 2, limit: 10, total: 1, totalPages: 1 },
            });
          }
          await answer.released;
          return HttpResponse.json(partnerImportPendingRowPageFixture);
        }),
      );
      renderTabs('?tab=pending&pendingPage=2');

      await waitFor(() => {
        expect(asked).toEqual([2, 1]);
      });
      expect(screen.getByText('Loading')).toBeVisible();
      answer.release();
      expect(await screen.findByRole('region', { name: CARD_ROW_5 })).toBeVisible();
    });
  });

  describe('a choice that comes back once the user moved on', () => {
    it('tells what was done in the corner once the next page is shown, and leaves the focus there', async () => {
      const answer = holdAnswer();
      answerPendingPages();
      server.use(
        http.post('*/partner-import-rows/:id/resolve', async () => {
          await answer.released;
          return HttpResponse.json({
            ...partnerImportPendingRowFixture,
            result: EPartnerImportRowResult.Imported,
            reason: null,
            partner: { id: 'pt-131', code: 'DT00131', name: 'Cty Minh An' },
          });
        }),
      );
      const view = renderTabs('?tab=pending');
      const card = within(await screen.findByRole('region', { name: CARD_ROW_5 }));
      await userEvent.click(await card.findByRole('button', { name: 'No, add a new partner' }));
      const next = within(screen.getByRole('navigation', { name: 'Pages' })).getByRole('button', {
        name: 'Next page',
      });
      await userEvent.click(next);
      expect(await screen.findByRole('region', { name: /^Row 6, / })).toBeVisible();

      answer.release();

      await waitFor(() => {
        expect(view.queryClient.isMutating()).toBe(0);
      });
      await waitFor(() => {
        expect(view.queryClient.isFetching()).toBe(0);
      });
      expect(
        screen.getByText('Partner DT00131 added from row 5 of the import DanhBaDoiTac-MISA.xlsx'),
      ).toBeVisible();
      expect(next).toHaveFocus();
    });

    it('drops a refusal that comes once another source is picked, and leaves the focus there', async () => {
      const answer = holdAnswer();
      server.use(
        http.post('*/partner-import-rows/:id/resolve', async () => {
          await answer.released;
          return HttpResponse.json({ code: EApiErrorCode.PermissionDenied }, { status: 403 });
        }),
        http.get('*/partner-import-rows/pending', ({ request }) =>
          HttpResponse.json(
            new URL(request.url).searchParams.get('source') === EPartnerImportSource.Sync
              ? { items: [], meta: { page: 1, limit: 10, total: 0, totalPages: 1 } }
              : partnerImportPendingRowPageFixture,
          ),
        ),
      );
      const view = renderTabs('?tab=pending');
      const card = within(await screen.findByRole('region', { name: CARD_ROW_5 }));
      await userEvent.click(await card.findByRole('button', { name: 'No, add a new partner' }));
      await userEvent.click(screen.getByRole('combobox', { name: 'Source' }));
      await userEvent.click(screen.getByRole('option', { name: 'Source: Sync' }));
      expect(await screen.findByText('No rows awaiting a choice')).toBeVisible();

      answer.release();

      await waitFor(() => {
        expect(view.queryClient.isMutating()).toBe(0);
      });
      await waitFor(() => {
        expect(view.queryClient.isFetching()).toBe(0);
      });
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(screen.getByRole('combobox', { name: 'Source' })).toHaveFocus();
    });
  });

  describe('the newest import, when it failed (UC 4.6 3a)', () => {
    const FAILED_TEXT = 'Import DanhBa-bo-sung-2028.xlsx failed at row 3. Upload the file again';

    it('tells the uploader once: the same message stays through pages and tabs', async () => {
      answerImportPages({
        1: [partnerImportFailedFixture],
        2: [olderImport('pi-0', 'DanhBa-thang-12.xlsx', '2027-01-04T02:00:00.000Z')],
      });
      renderTabs();
      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent(FAILED_TEXT);

      await userEvent.click(within(importPager()).getByRole('button', { name: 'Next page' }));
      const list = await importList();
      expect(
        await within(list).findByRole('button', { name: /^DanhBa-thang-12\.xlsx/ }),
      ).toBeVisible();
      await userEvent.click(within(importPager()).getByRole('button', { name: 'Previous page' }));
      await goToTab(/^Awaiting choice/);
      await goToTab(/^Imports/);

      // Put back on the page, the message would be heard again each time.
      expect(screen.getByRole('alert')).toBe(alert);
    });

    it('says nothing more of an import that fails while the page is open', async () => {
      const newest = { current: runningImport };
      answerNewest(newest);
      const view = renderTabs();
      expect(await importStatus()).toHaveTextContent(
        /^Import DanhBa-bo-sung-2028\.xlsx: Processing$/,
      );

      newest.current = partnerImportFailedFixture;
      await view.queryClient.invalidateQueries();

      // Its result, shown and read out, says where it stopped.
      expect(await screen.findByText('Stopped at row 3 of 10')).toBeVisible();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    it('tells it of an import that stopped while the page was left, running then', async () => {
      const newest = { current: runningImport };
      answerNewest(newest);
      renderWithProviders(<TabsLeftAndBack />, { hasUrlMemory: true });
      expect(await importStatus()).toHaveTextContent(/: Processing$/);

      await userEvent.click(screen.getByRole('button', { name: 'Leave or come back' }));
      newest.current = partnerImportFailedFixture;
      await userEvent.click(screen.getByRole('button', { name: 'Leave or come back' }));

      // What the page had read says it runs; what it reads on coming back says it failed.
      expect(await screen.findByRole('alert')).toHaveTextContent(FAILED_TEXT);
    });
  });
});
