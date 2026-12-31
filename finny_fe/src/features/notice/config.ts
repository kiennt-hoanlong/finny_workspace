import { LARK_OPEN_PATH } from '@finny/shared';

import { APP_PATHS } from '@/constants';

/** "Quản trị › Kết nối › Thông báo đã gửi" (FIN-04 UC-02): under the system module. */
export const NOTICES_PATH = APP_PATHS.notices;

/** The page a button "Mở trong Finny" opens: it leads on to the record of the notice. */
export const NOTICE_OPEN_ROUTE = `${LARK_OPEN_PATH}/:id`;

/** How long the search box waits after the last keystroke before it searches. */
export const NOTICE_SEARCH_DEBOUNCE_MS = 300;

/** How often a batch under way, and the rows it sends, are read again. */
export const RESEND_BATCH_POLL_MS = 1500;

/**
 * How many times a batch is asked about before the screen stops waiting: fifty notices of ten
 * seconds each, and room to spare. The batch goes on at the server either way.
 */
export const RESEND_BATCH_MAX_POLLS = 480;
