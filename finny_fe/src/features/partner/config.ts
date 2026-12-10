/**
 * Where the partner pages live. They move under the catalog module together with the list page
 * when the app shell lands (FIN-03 plan, P0-T05.8): only `PARTNERS_PATH` changes then.
 */
export const PARTNERS_PATH = '/partners';

export const NEW_PARTNER_PATH = `${PARTNERS_PATH}/new`;

export const getPartnerPath = (id: string): string => `${PARTNERS_PATH}/${encodeURIComponent(id)}`;

export const getEditPartnerPath = (id: string): string => `${getPartnerPath(id)}/edit`;
