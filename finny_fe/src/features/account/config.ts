import { APP_PATHS } from '@/constants';

/** Where the chart lives: under "Danh mục", so the side menu marks that module. */
export const ACCOUNTS_PATH = APP_PATHS.accounts;

/** The search param that names the account selected on the tree, whose detail is open. */
export const SELECTED_ACCOUNT_PARAM = 'account';

/** How long the search box waits after the last keystroke before it searches. */
export const ACCOUNT_SEARCH_DEBOUNCE_MS = 300;
