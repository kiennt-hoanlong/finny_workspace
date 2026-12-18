import { EFiscalYearFileKind } from '@finny/shared';

import { APP_PATHS } from '@/constants';
import { BACKEND_PROXY_PATH } from '@/lib';

/** Where the fiscal years live: under "Danh mục", so the side menu marks that module. */
export const FISCAL_YEARS_PATH = APP_PATHS.fiscalYears;

/** The periods of one year: "Danh mục › Năm và kỳ › 2027". */
export const composeFiscalYearPath = (id: string): string =>
  `${FISCAL_YEARS_PATH}/${encodeURIComponent(id)}`;

/** The search param that names the year selected on the list (QT-93 a, b). */
export const SELECTED_FISCAL_YEAR_PARAM = 'year';

/**
 * How long the browser waits for the upload of one file: 20 MB as base64 takes longer than the
 * wait of an ordinary call.
 */
export const FISCAL_YEAR_FILE_UPLOAD_TIMEOUT_MS = 120_000;

const FILE_SEGMENTS: Record<EFiscalYearFileKind, string> = {
  [EFiscalYearFileKind.TaxNotice]: 'tax-notice',
  [EFiscalYearFileKind.Statements]: 'statements',
};

/**
 * Where the browser downloads a file of a saved year from. A plain link: the same-origin
 * pass-through adds the session to it as to any read.
 */
export const composeFiscalYearFileUrl = (id: string, kind: EFiscalYearFileKind): string =>
  `${BACKEND_PROXY_PATH}/fiscal-years/${encodeURIComponent(id)}/files/${FILE_SEGMENTS[kind]}`;
