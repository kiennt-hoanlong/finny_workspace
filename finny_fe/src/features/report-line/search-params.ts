import { EReportTemplate } from '@finny/shared';
import { parseAsString, parseAsStringLiteral } from 'nuqs';

import { SELECTED_REPORT_LINE_PARAM } from './config';

export const REPORT_TEMPLATES = Object.values(EReportTemplate);

/** 4.5 bước 2: every line, or those without an account, the totals, the bracketed ones. */
export const REPORT_LINE_FILTERS = ['all', 'unassigned', 'total', 'negative'] as const;

export type TReportLineFilter = (typeof REPORT_LINE_FILTERS)[number];

/** URL state of the screen: the statement, the search, the filter and the line whose rows show. */
export const reportLinePageSearchParams = {
  template: parseAsStringLiteral(REPORT_TEMPLATES).withDefault(EReportTemplate.B01),
  q: parseAsString.withDefault(''),
  filter: parseAsStringLiteral(REPORT_LINE_FILTERS).withDefault('all'),
  [SELECTED_REPORT_LINE_PARAM]: parseAsString,
};
