import { EApprovalRequestStatus } from '@finny/shared';
import { parseAsString, parseAsStringLiteral } from 'nuqs';

import { SELECTED_APPROVAL_PARAM } from './config';

/** Filter value that keeps every company or every status: the default. */
export const APPROVAL_FILTER_ALL = 'all';

export const APPROVAL_STATUS_FILTERS = [
  APPROVAL_FILTER_ALL,
  ...Object.values(EApprovalRequestStatus),
] as const;

/** URL state of the screen: the two filters of the design and the request whose detail shows. */
export const approvalPageSearchParams = {
  company: parseAsString.withDefault(APPROVAL_FILTER_ALL),
  status: parseAsStringLiteral(APPROVAL_STATUS_FILTERS).withDefault(APPROVAL_FILTER_ALL),
  [SELECTED_APPROVAL_PARAM]: parseAsString,
};
