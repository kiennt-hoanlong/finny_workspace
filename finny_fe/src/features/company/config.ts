import { APP_PATHS } from '@/constants';

/** Where the company pages live: under the system module, so the side menu marks that module. */
export const COMPANIES_PATH = APP_PATHS.companies;

export const getCompanyPath = (id: string): string => `${COMPANIES_PATH}/${encodeURIComponent(id)}`;
