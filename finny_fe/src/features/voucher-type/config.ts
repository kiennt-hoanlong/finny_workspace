import { ERegulationTopic } from '@finny/shared';

import { APP_PATHS } from '@/constants';
import { ACCOUNTING_POLICIES_PATH, EPolicyTab } from '@/features/accounting-policy';

/** "Danh mục › Loại chứng từ" (FIN-02 UC 4.10). */
export const VOUCHER_TYPES_PATH = APP_PATHS.voucherTypes;

/** The search param that names the type selected on the list (QT-93 a, b). */
export const SELECTED_VOUCHER_TYPE_PARAM = 'type';

/** The id of the route of a new type: "Thêm loại chứng từ" (bước 2). */
export const NEW_VOUCHER_TYPE_SEGMENT = 'new';

/** Bảng 4.10b dòng 3 "Ghi chú": the longest note the backend takes. */
export const ATTACHMENT_RULE_NOTE_MAX_LENGTH = 2000;

export const VOUCHER_TYPE_SEARCH_DEBOUNCE_MS = 300;

/** The longest search text the box takes: a name of a type is at most this long. */
export const VOUCHER_TYPE_SEARCH_MAX_LENGTH = 200;

export const composeVoucherTypePath = (id: string): string =>
  `${VOUCHER_TYPES_PATH}/${encodeURIComponent(id)}`;

export const NEW_VOUCHER_TYPE_PATH = composeVoucherTypePath(NEW_VOUCHER_TYPE_SEGMENT);

/** The list with one type selected (QT-93 a): where "Hủy" of the detail leads. */
export const composeVoucherTypeListPath = (selectedId: string | null): string =>
  selectedId === null
    ? VOUCHER_TYPES_PATH
    : `${VOUCHER_TYPES_PATH}?${new URLSearchParams({ [SELECTED_VOUCHER_TYPE_PARAM]: selectedId }).toString()}`;

/** 3b "Khai báo quy chế": the regulations of UC 4.7, on the topic Chứng từ. */
export const DECLARE_REGULATION_PATH = `${ACCOUNTING_POLICIES_PATH}?${new URLSearchParams({
  tab: EPolicyTab.Regulations,
  topic: ERegulationTopic.Voucher,
}).toString()}`;
