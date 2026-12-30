import { EPartnerImportSource, PARTNER_IMPORT_REVIEW_RESULTS } from '@finny/shared';
import { createSerializer, parseAsInteger, parseAsString, parseAsStringLiteral } from 'nuqs';

import { IMPORT_PARTNERS_PATH } from './config';
import { PARTNER_FILTER_ALL } from './search-params';

import type { IPartnerImportRowQuery } from '@finny/shared';
import type { inferParserType } from 'nuqs';

export const PARTNER_IMPORT_REVIEW_FILTERS = [
  PARTNER_FILTER_ALL,
  ...PARTNER_IMPORT_REVIEW_RESULTS,
] as const;

export type TPartnerImportReviewFilter = (typeof PARTNER_IMPORT_REVIEW_FILTERS)[number];

export const PARTNER_IMPORT_SOURCE_FILTERS = [
  PARTNER_FILTER_ALL,
  EPartnerImportSource.Excel,
  EPartnerImportSource.Sync,
] as const;

export type TPartnerImportSourceFilter = (typeof PARTNER_IMPORT_SOURCE_FILTERS)[number];

/** The two tabs of design 4.6. */
export const PARTNER_IMPORT_TABS = ['runs', 'pending'] as const;

export type TPartnerImportTab = (typeof PARTNER_IMPORT_TABS)[number];

/** Imports a page of the "Lượt nhập" tab lists, and rows a page of the import shown lists. */
export const PARTNER_IMPORT_PAGE_SIZE = 20;

/** Rows a page of the "Dòng chờ chọn" tab lists: each is a card with its own choices. */
export const PARTNER_IMPORT_PENDING_PAGE_SIZE = 10;

/**
 * The API's largest page: the codes an import gave, its rows without their bank account, the
 * imports the run filter offers.
 */
export const PARTNER_IMPORT_MAX_PAGE_SIZE = 100;

/**
 * URL state of the import page. "Lượt nhập": the page of imports, the import shown under the
 * list (none shows the newest), which of its rows are listed, and the page of its rows, of those
 * given a code and of those without their bank account. "Dòng chờ chọn": the source and the import
 * the rows are narrowed to, and the page.
 */
export const partnerImportSearchParams = {
  tab: parseAsStringLiteral(PARTNER_IMPORT_TABS).withDefault('runs'),
  runsPage: parseAsInteger.withDefault(1),
  run: parseAsString.withDefault(''),
  result: parseAsStringLiteral(PARTNER_IMPORT_REVIEW_FILTERS).withDefault(PARTNER_FILTER_ALL),
  rowsPage: parseAsInteger.withDefault(1),
  assignedPage: parseAsInteger.withDefault(1),
  accountsPage: parseAsInteger.withDefault(1),
  pendingSource: parseAsStringLiteral(PARTNER_IMPORT_SOURCE_FILTERS).withDefault(
    PARTNER_FILTER_ALL,
  ),
  pendingRun: parseAsString.withDefault(''),
  pendingPage: parseAsInteger.withDefault(1),
};

export type TPartnerImportParams = inferParserType<typeof partnerImportSearchParams>;

/** Another import under the list: all the rows it did not write, each of its lists from the start. */
export const toShownPartnerImport = (
  run: string,
): Pick<TPartnerImportParams, 'run' | 'result' | 'rowsPage' | 'assignedPage' | 'accountsPage'> => ({
  run,
  result: PARTNER_FILTER_ALL,
  rowsPage: 1,
  assignedPage: 1,
  accountsPage: 1,
});

const serializePartnerImport = createSerializer(partnerImportSearchParams);

/**
 * Where "Nhập từ Excel" goes (UC 4.6, sync step 7): straight to the rows waiting for a choice, or to
 * the imports when none waits.
 */
export const getPartnerImportPath = (pendingCount: number): string =>
  serializePartnerImport(IMPORT_PARTNERS_PATH, { tab: pendingCount > 0 ? 'pending' : 'runs' });

/** The import page with the result of one import under the list, whatever page lists it. */
export const getPartnerImportRunPath = (run: string): string =>
  serializePartnerImport(IMPORT_PARTNERS_PATH, { run });

/** The rows to ask the API for when the filter reads `value`: no result asks for all three. */
export const toPartnerImportRowQuery = (
  value: TPartnerImportReviewFilter,
): Pick<IPartnerImportRowQuery, 'result'> =>
  value === PARTNER_FILTER_ALL ? {} : { result: value };
