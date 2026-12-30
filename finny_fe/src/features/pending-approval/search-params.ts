import {
  parseAsBoolean,
  parseAsInteger,
  parseAsString,
  parseAsStringLiteral,
  useQueryStates,
} from 'nuqs';

import { PENDING_APPROVAL_KINDS } from './config';

/** URL state of the list (Bảng 3.8). No kind, or one that does not exist, is "Tất cả". */
export const pendingApprovalSearchParams = {
  kind: parseAsStringLiteral(PENDING_APPROVAL_KINDS),
  companyId: parseAsString,
  missingFile: parseAsBoolean.withDefault(false),
  page: parseAsInteger.withDefault(1),
};

export const usePendingApprovalParams = () => useQueryStates(pendingApprovalSearchParams);
