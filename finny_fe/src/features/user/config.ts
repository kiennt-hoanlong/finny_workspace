import { APP_PATHS } from '@/constants';

/** Where the user pages live: under the system module, so the side menu marks that module. */
export const USERS_PATH = APP_PATHS.users;

export const getUserPath = (id: string): string => `${USERS_PATH}/${encodeURIComponent(id)}`;
