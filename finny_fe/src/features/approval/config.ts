import { EApprovalTargetType } from '@finny/shared';

import { APP_PATHS, CASH_SOURCE_PARAM } from '@/constants';
import { BACKEND_PROXY_PATH } from '@/lib';

/** "Quản trị › Xác nhận của Tổng giám đốc" (FIN-21 UC 4.9). */
export const CEO_APPROVALS_PATH = APP_PATHS.ceoApprovals;

/** The search param that names the request whose detail shows. */
export const SELECTED_APPROVAL_PARAM = 'request';

/** Where an evidence file of a request downloads from: a plain link through the pass-through. */
export const composeApprovalFileUrl = (id: string, fileId: string): string =>
  `${BACKEND_PROXY_PATH}/approvals/${encodeURIComponent(id)}/files/${encodeURIComponent(fileId)}`;

/** "Mở bản ghi đích" (Bảng 4.9b row 10): the record in the screen of its module. */
export const composeApprovalTargetPath = (
  targetType: EApprovalTargetType,
  targetId: string,
): string => {
  const search = new URLSearchParams({ [CASH_SOURCE_PARAM]: targetId });
  return targetType === EApprovalTargetType.CashSource
    ? `${APP_PATHS.cashSources}?${search.toString()}`
    : APP_PATHS.catalogs;
};
