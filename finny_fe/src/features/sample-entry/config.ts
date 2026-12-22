import { APP_PATHS } from '@/constants';

/** "Danh mục › Nghiệp vụ mẫu" (FIN-02 UC 4.11). */
export const SAMPLE_ENTRIES_PATH = APP_PATHS.sampleEntries;

/** The search param that names the entry selected on the list (QT-93 a, b). */
export const SELECTED_SAMPLE_ENTRY_PARAM = 'entry';

/** FIN-02 mục 2.3 dòng 7: 50 rows a page. */
export const SAMPLE_ENTRY_PAGE_SIZE = 50;

export const SAMPLE_ENTRY_SEARCH_DEBOUNCE_MS = 300;

/** The longest search text the box takes: a name of an entry is at most this long. */
export const SAMPLE_ENTRY_SEARCH_MAX_LENGTH = 255;
