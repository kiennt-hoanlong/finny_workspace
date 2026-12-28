import { EReconciliationRunKind, EReconciliationRunStatus } from '@finny/shared';
import { parseAsBoolean, parseAsInteger, parseAsString, parseAsStringLiteral } from 'nuqs';

import { parseAsIsoDay } from '@/lib';

import type { IReconciliationRunListQuery } from '@finny/shared';
import type { inferParserType } from 'nuqs';

/** The two tabs. `open` is the value `OPEN_DISCREPANCIES_PATH` of the journal feature links with. */
export const RECONCILIATION_TABS = ['runs', 'open'] as const;

export type TReconciliationTab = (typeof RECONCILIATION_TABS)[number];

/**
 * URL state of "Đối soát số dư" (UC 4.13). A Lark message links with `run` (QT-57 a), the
 * "Kế toán" page with `tab`. No day filter until the user sets one.
 */
export const reconciliationSearchParams = {
  tab: parseAsStringLiteral(RECONCILIATION_TABS).withDefault('runs'),
  /** The run on screen. Without it: the newest run of the list. */
  run: parseAsString,
  /** The line the "Xử lý chênh lệch" card is about. Without it: the first line of the table. */
  line: parseAsString,
  /** The page of the runs. */
  page: parseAsInteger.withDefault(1),
  /** The page of the lines of the run on screen. */
  linePage: parseAsInteger.withDefault(1),
  /** The page of "Dòng chưa xử lý". */
  openPage: parseAsInteger.withDefault(1),
  from: parseAsIsoDay,
  to: parseAsIsoDay,
  kind: parseAsStringLiteral(Object.values(EReconciliationRunKind)),
  status: parseAsStringLiteral(Object.values(EReconciliationRunStatus)),
  openOnly: parseAsBoolean.withDefault(false),
};

export type TReconciliationParams = inferParserType<typeof reconciliationSearchParams>;

/** What the list of runs is asked with. A filter left empty is not sent. */
export const toRunListQuery = ({
  page,
  from,
  to,
  kind,
  status,
  openOnly,
}: TReconciliationParams): IReconciliationRunListQuery => ({
  page,
  from: from ?? undefined,
  to: to ?? undefined,
  kind: kind ?? undefined,
  status: status ?? undefined,
  openOnly: openOnly || undefined,
});
