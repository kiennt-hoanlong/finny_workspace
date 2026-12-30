import { APP_PATHS } from '@/constants';

/** Where the partner pages live: under the catalog module, so the side menu marks that module. */
export const PARTNERS_PATH = APP_PATHS.partners;

export const NEW_PARTNER_PATH = `${PARTNERS_PATH}/new`;

export const IMPORT_PARTNERS_PATH = APP_PATHS.partnerImport;

/** The merge suggestions waiting for an accountant (design 4.9). */
export const PARTNER_MERGE_SUGGESTIONS_PATH = APP_PATHS.partnerMergeSuggestions;

/** The compare page of one merge suggestion, where it is confirmed or rejected (design 4.9). */
export const getPartnerMergeSuggestionPath = (id: string): string =>
  `${PARTNER_MERGE_SUGGESTIONS_PATH}/${encodeURIComponent(id)}`;

export const getPartnerPath = (id: string): string => `${PARTNERS_PATH}/${encodeURIComponent(id)}`;

export const getEditPartnerPath = (id: string): string => `${getPartnerPath(id)}/edit`;

/** The page of a code change request (design 4.10): the link in the Lark message opens it. */
export const getPartnerCodeChangePath = (id: string): string =>
  `${PARTNERS_PATH}/code-changes/${encodeURIComponent(id)}`;

/** Points at "Lịch sử gộp" of a partner's page, where a merge just done leads (UC 4.9 step 7). */
export const PARTNER_MERGE_HISTORY_HASH = '#merge-history';

/** Points at the row of a request in "Yêu cầu đổi mã" of its partner's page (UC 4.3 step 1). */
export const getPartnerCodeChangeHash = (id: string): string => `#code-change-${id}`;
