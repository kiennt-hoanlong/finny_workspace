/** The value of the state filter that keeps every session: a select has no `null`. */
export const SESSION_STATE_ALL = 'ALL';

/** The row of the user filter that keeps everyone. Never sent, never in the URL. */
export const SESSION_USER_ALL = 'ALL';

/** The two tabs of the "Phiên đăng nhập" page (FIN-01 UC 4.12). */
export const SESSIONS_TABS = ['sessions', 'attempts'] as const;

export type TSessionsTab = (typeof SESSIONS_TABS)[number];

/** How long the email box waits after the last keystroke before it searches. */
export const ATTEMPT_EMAIL_DEBOUNCE_MS = 300;
