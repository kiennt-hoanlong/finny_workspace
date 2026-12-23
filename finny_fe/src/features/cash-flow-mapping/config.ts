import { ACCOUNT_CODE_MAX_LENGTH } from '@finny/shared';

import { APP_PATHS } from '@/constants';

/** "Danh mục › Nối lưu chuyển tiền" (FIN-02 UC 4.19). */
export const CASH_FLOW_MAPPINGS_PATH = APP_PATHS.cashFlowMappings;

/** The search param that names the row selected on the list (QT-93 a, b). */
export const SELECTED_MAPPING_PARAM = 'mapping';

/** FIN-02 mục 2.3 dòng 7: 50 rows a page. */
export const MAPPING_PAGE_SIZE = 50;

export const MAPPING_SEARCH_DEBOUNCE_MS = 300;

/** The search is on the number of the contra account. */
export const MAPPING_SEARCH_MAX_LENGTH = ACCOUNT_CODE_MAX_LENGTH;
