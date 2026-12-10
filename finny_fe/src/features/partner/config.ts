import { APP_PATHS } from '@/constants';

/** Where the partner pages live: under the catalog module, so the side menu marks that module. */
export const PARTNERS_PATH = APP_PATHS.partners;

export const NEW_PARTNER_PATH = `${PARTNERS_PATH}/new`;

export const IMPORT_PARTNERS_PATH = `${PARTNERS_PATH}/import`;

export const getPartnerPath = (id: string): string => `${PARTNERS_PATH}/${encodeURIComponent(id)}`;

export const getEditPartnerPath = (id: string): string => `${getPartnerPath(id)}/edit`;

/** The page of a code change request (design 4.10): the link in the Lark message opens it. */
export const getPartnerCodeChangePath = (id: string): string =>
  `${PARTNERS_PATH}/code-changes/${encodeURIComponent(id)}`;
