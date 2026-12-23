import { APP_PATHS } from '@/constants';

/** "Danh mục › Chỉ tiêu báo cáo" (FIN-02 UC 4.5). */
export const REPORT_LINES_PATH = APP_PATHS.reportLines;

/** The search param that holds the code of the line whose rows are open. */
export const SELECTED_REPORT_LINE_PARAM = 'line';

export const REPORT_LINE_SEARCH_DEBOUNCE_MS = 300;

/** The longest search text the box takes: the name of a line is shorter. */
export const REPORT_LINE_SEARCH_MAX_LENGTH = 255;
