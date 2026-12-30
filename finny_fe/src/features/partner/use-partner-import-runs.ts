import { useQueryStates } from 'nuqs';

import {
  PARTNER_IMPORT_MAX_PAGE_SIZE,
  PARTNER_IMPORT_PAGE_SIZE,
  partnerImportSearchParams,
  toPartnerImportRowQuery,
  toShownPartnerImport,
} from './import-search-params';
import { isPastLastPage, usePageWithinRange } from './use-page-within-range';
import { usePartnerImportWorkbook } from './use-partner-import-workbook';
import {
  usePartnerImportAccountNotesQuery,
  usePartnerImportAssignedCodesQuery,
  usePartnerImportErrorRowsMutation,
  usePartnerImportQuery,
  usePartnerImportRowsQuery,
  usePartnerImportsQuery,
} from './use-partner-imports';

import type { IPartnerImport } from '@finny/shared';

import type { TPartnerImportReviewFilter } from './import-search-params';

/**
 * The "Lượt nhập" tab (design 4.6, steps 1 to 3): the imports and the one shown under them. No
 * import in the URL shows the first one listed, until the user narrows or pages its rows. Its
 * first page is the query `useWatchPartnerImports` keeps above the tabs. The page left stays
 * listed while the next one is read, faded, but it picks nothing: none of its imports was picked,
 * and none can be.
 */
export const usePartnerImportRuns = () => {
  const [params, setParams] = useQueryStates(partnerImportSearchParams);
  const runs = usePartnerImportsQuery({ page: params.runsPage, limit: PARTNER_IMPORT_PAGE_SIZE });
  const firstListed = runs.isPlaceholderData ? undefined : runs.data?.items[0];
  const selectedId = params.run || firstListed?.id;
  const run = usePartnerImportQuery(selectedId);
  // Until its own read comes, the import picked is shown as listed: its result stays on the page.
  const shownRun = run.data ?? runs.data?.items.find((item) => item.id === selectedId);
  const errorRows = usePartnerImportErrorRowsMutation();
  const workbook = usePartnerImportWorkbook();

  usePageWithinRange(runs, (page) => {
    void setParams({ runsPage: page });
  });

  const show = (id: string, runsPage = params.runsPage) => {
    void setParams({ runsPage, ...toShownPartnerImport(id) });
  };

  const downloadErrors = (target: IPartnerImport) => {
    void workbook.downloadErrors(target, errorRows.mutateAsync);
  };

  return {
    runs,
    isPastLast: isPastLastPage(runs.data?.meta),
    run,
    shownRun,
    selectedId: selectedId ?? '',
    select: (id: string) => {
      show(id);
    },
    changeRunsPage: (page: number) => {
      show('', page);
    },
    downloadErrors,
    isSavingFile: workbook.isSaving,
    fileErrorText: workbook.errorText,
  };
};

/**
 * What the import shown under the list found, once it has finished: the rows it did not write,
 * narrowed by the result filter, the codes it gave, and the rows whose bank account it left out.
 * Narrowing or paging a list writes the import into the URL, so a newer import listed first does
 * not take its place and its filter.
 */
export const usePartnerImportRunRows = (run: IPartnerImport) => {
  const [params, setParams] = useQueryStates(partnerImportSearchParams);
  const rows = usePartnerImportRowsQuery(run, {
    page: params.rowsPage,
    limit: PARTNER_IMPORT_PAGE_SIZE,
    ...toPartnerImportRowQuery(params.result),
  });
  const assigned = usePartnerImportAssignedCodesQuery(run, {
    page: params.assignedPage,
    limit: PARTNER_IMPORT_MAX_PAGE_SIZE,
  });
  const accountNotes = usePartnerImportAccountNotesQuery(run, {
    page: params.accountsPage,
    limit: PARTNER_IMPORT_MAX_PAGE_SIZE,
  });

  const setRowsPage = (page: number) => {
    void setParams({ run: run.id, rowsPage: page });
  };
  const setAssignedPage = (page: number) => {
    void setParams({ run: run.id, assignedPage: page });
  };
  const setAccountNotesPage = (page: number) => {
    void setParams({ run: run.id, accountsPage: page });
  };

  usePageWithinRange(rows, setRowsPage);
  usePageWithinRange(assigned, setAssignedPage);
  usePageWithinRange(accountNotes, setAccountNotesPage);

  return {
    filter: params.result,
    setFilter: (result: TPartnerImportReviewFilter) => {
      void setParams({ run: run.id, result, rowsPage: 1 });
    },
    rows,
    isPastLast: isPastLastPage(rows.data?.meta),
    setRowsPage,
    assigned,
    setAssignedPage,
    accountNotes,
    setAccountNotesPage,
  };
};
