import { EApprovalTargetType } from '@finny/shared';

import {
  APP_PATHS,
  CASH_SOURCE_LINKED_PARAM,
  CASH_SOURCE_PARAM,
  POLICY_CHOICES_TAB,
  POLICY_TAB_PARAM,
} from '@/constants';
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
  if (targetType === EApprovalTargetType.CashSource) {
    return `${APP_PATHS.cashSources}?${new URLSearchParams({ [CASH_SOURCE_PARAM]: targetId, [CASH_SOURCE_LINKED_PARAM]: 'true' }).toString()}`;
  }
  // FIN-02 4.7: the tab with "Tham số kiểm soát".
  if (targetType === EApprovalTargetType.ControlSetting) {
    return `${APP_PATHS.accountingPolicies}?${new URLSearchParams({ [POLICY_TAB_PARAM]: POLICY_CHOICES_TAB }).toString()}`;
  }
  // FIN-02 4.3 3c: the year selected on the list (its search param `year`).
  if (targetType === EApprovalTargetType.FiscalYear) {
    return `${APP_PATHS.fiscalYears}?${new URLSearchParams({ year: targetId }).toString()}`;
  }
  // A period is reached through its year, which the request does not name.
  if (targetType === EApprovalTargetType.AccountingPeriod) return APP_PATHS.fiscalYears;
  return APP_PATHS.catalogs;
};
