import { APP_PATHS, CASH_SOURCE_PARAM } from '@/constants';

/** "Danh mục › Nguồn tiền" (FIN-02 UC 4.16). */
export const CASH_SOURCES_PATH = APP_PATHS.cashSources;

/** The search param that names the source selected on the list (QT-93 a, b). */
export const SELECTED_CASH_SOURCE_PARAM = CASH_SOURCE_PARAM;

/** The list with one source selected: where a lock of its custodian leads (FIN-01 UC 4.5, 5a). */
export const composeCashSourcePath = (id: string): string =>
  `${CASH_SOURCES_PATH}?${new URLSearchParams({ [SELECTED_CASH_SOURCE_PARAM]: id }).toString()}`;

/** FIN-02 mục 2.3 dòng 7: a long list shows 50 rows a page. */
export const CASH_SOURCE_PAGE_SIZE = 50;
