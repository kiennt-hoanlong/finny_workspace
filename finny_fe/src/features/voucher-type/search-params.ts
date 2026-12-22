import { EAuditModule, EVoucherTypeStatusFilter } from '@finny/shared';
import { parseAsString, parseAsStringLiteral } from 'nuqs';

import { SELECTED_VOUCHER_TYPE_PARAM } from './config';

import type { IVoucherTypeListQuery } from '@finny/shared';
import type { inferParserType } from 'nuqs';

/** The module filter left at its default: every module. */
export const VOUCHER_TYPE_MODULE_ALL = 'all';

/** Only the modules of the FIN-01 catalogue (kiểm thêm 2, FIN-01 QT-29 b). */
export const VOUCHER_TYPE_MODULE_FILTERS = [
  VOUCHER_TYPE_MODULE_ALL,
  ...Object.values(EAuditModule),
] as const;

export const VOUCHER_TYPE_STATUS_FILTERS = Object.values(EVoucherTypeStatusFilter);

/** URL state of the list: search, module, status (Đang dùng by default) and the row selected. */
export const voucherTypePageSearchParams = {
  q: parseAsString.withDefault(''),
  module: parseAsStringLiteral(VOUCHER_TYPE_MODULE_FILTERS).withDefault(VOUCHER_TYPE_MODULE_ALL),
  status: parseAsStringLiteral(VOUCHER_TYPE_STATUS_FILTERS).withDefault(
    EVoucherTypeStatusFilter.Active,
  ),
  [SELECTED_VOUCHER_TYPE_PARAM]: parseAsString,
};

export type TVoucherTypePageParams = inferParserType<typeof voucherTypePageSearchParams>;

/** The query of the API for what the page shows; the default module is left out. */
export const toVoucherTypeQuery = ({
  q,
  module,
  status,
}: TVoucherTypePageParams): IVoucherTypeListQuery => ({
  ...(q.trim() === '' ? {} : { search: q.trim() }),
  ...(module === VOUCHER_TYPE_MODULE_ALL ? {} : { moduleCode: module }),
  status,
});
