import { EProjectStatus } from '@finny/shared';
import { parseAsInteger, parseAsString, parseAsStringLiteral } from 'nuqs';

import { ALL_CHOICE, PROJECT_PARAMS, PROJECT_SORT_KEYS, SORT_DIRECTIONS } from './config';

export const PROJECT_STATUS_FILTERS = [...Object.values(EProjectStatus), ALL_CHOICE] as const;

export type TProjectStatusFilter = (typeof PROJECT_STATUS_FILTERS)[number];

/**
 * URL state of the list (UC 4.15 bước 1): "Đang thực hiện" by default, the newest start first.
 * Without a page the list opens where the selected row is (QT-93 a).
 */
export const projectPageSearchParams = {
  [PROJECT_PARAMS.search]: parseAsString.withDefault(''),
  [PROJECT_PARAMS.status]: parseAsStringLiteral(PROJECT_STATUS_FILTERS).withDefault(
    EProjectStatus.InProgress,
  ),
  [PROJECT_PARAMS.customer]: parseAsString.withDefault(ALL_CHOICE),
  [PROJECT_PARAMS.sort]: parseAsStringLiteral(PROJECT_SORT_KEYS).withDefault('startDate'),
  [PROJECT_PARAMS.direction]: parseAsStringLiteral(SORT_DIRECTIONS).withDefault('desc'),
  [PROJECT_PARAMS.page]: parseAsInteger,
  [PROJECT_PARAMS.selected]: parseAsString,
};
