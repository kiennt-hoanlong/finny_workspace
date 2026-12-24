import { formatVnDateTime } from '@/lib';

import { MAPPING_PAGE_SIZE } from './config';
import { CASH_FLOW_FILTER_ALL, EXCLUDED_INDICATOR } from './search-params';

import type { ICashFlowMapping, ICashFlowTarget, ICodedRef } from '@finny/shared';
import type { TFunction } from 'i18next';

import type { ICashFlowMappingFormValues } from './schemas';
import type { TMappingFilters, TMappingSortKey, TSortDirection } from './search-params';

/** Codes go digit by digit, as the chart lists its accounts: 1121 before 331. */
const COLLATOR = new Intl.Collator('vi', { sensitivity: 'base' });

/** "02 Tiền chi trả cho người cung cấp". */
export const composeRefText = (ref: ICodedRef): string => `${ref.code} ${ref.name}`;

/** "Tiền ra, 331, NV060": how every sentence names a row; the sample transaction only when set. */
export const composeMappingName = (
  t: TFunction<'cashFlowMapping'>,
  [direction = '', account = '', entry = '']: readonly string[],
): string =>
  [t(`direction.${direction}`, { defaultValue: direction }), account, entry]
    .filter((part) => part !== '')
    .join(', ');

/** The parts `composeMappingName` reads, as the backend quotes them in a refusal. */
export const getMappingParts = ({
  direction,
  contraAccount,
  sampleEntry,
}: ICashFlowMapping): string[] => [direction, contraAccount.code, sampleEntry?.code ?? ''];

/** "chỉ tiêu 21" or "Không tính", in the sentence after a save (issue #69 dòng 2, 4). */
export const composeTargetText = (
  t: TFunction<'cashFlowMapping'>,
  { indicator }: ICashFlowMapping,
): string => (indicator ? t('target.indicator', { code: indicator.code }) : t('target.excluded'));

/** What "Thử tra" answers: the line, "Không tính" or "Chưa phân loại" (QT-92). */
export const composeLookupText = (
  t: TFunction<'cashFlowMapping'>,
  { classification, indicator }: ICashFlowTarget,
): string => {
  if (indicator) return composeRefText(indicator);
  return t(classification === EXCLUDED_INDICATOR ? 'target.excluded' : 'target.unclassified');
};

/** Issue #74: "Trần Thị B · 14/02/2027 10:05"; a preloaded row nobody changed has none. */
export const composeUpdatedText = ({ updatedByName, updatedAt }: ICashFlowMapping): string =>
  updatedByName === null ? '' : `${updatedByName} · ${formatVnDateTime(new Date(updatedAt))}`;

/** The text a column sorts by. */
const SORT_VALUES: Record<TMappingSortKey, (row: ICashFlowMapping) => string> = {
  direction: ({ direction }) => direction,
  contraAccount: ({ contraAccount }) => contraAccount.code,
  sampleEntry: ({ sampleEntry }) => sampleEntry?.code ?? '',
  indicator: ({ indicator }) => indicator?.code ?? '',
  origin: ({ isSeeded }) => (isSeeded ? '0' : '1'),
  updatedBy: ({ updatedByName, updatedAt }) => (updatedByName === null ? '' : updatedAt),
};

/**
 * FIN-02 mục 2.3 dòng 7: the rows by the column pressed. Ties, and the list before any press, keep
 * the order of the backend: by direction, then by line.
 */
export const sortMappings = (
  rows: readonly ICashFlowMapping[],
  key: TMappingSortKey | null,
  direction: TSortDirection,
): ICashFlowMapping[] => {
  if (key === null) return [...rows];
  const sign = direction === 'asc' ? 1 : -1;
  const valueOf = SORT_VALUES[key];
  return [...rows].sort((a, b) => sign * COLLATOR.compare(valueOf(a), valueOf(b)));
};

type TRowId = Pick<ICashFlowMapping, 'id'>;

/** The rows of one page, the first page being 1. */
export const getMappingPage = <TRow>(rows: readonly TRow[], page: number): TRow[] =>
  rows.slice((page - 1) * MAPPING_PAGE_SIZE, page * MAPPING_PAGE_SIZE);

/** QT-93 a: without a page asked, the list opens on the page of the selected row. */
export const resolveMappingPage = (
  askedPage: number | null,
  rows: readonly TRowId[],
  selectedId: string | null,
): number => {
  const lastPage = Math.max(1, Math.ceil(rows.length / MAPPING_PAGE_SIZE));
  if (askedPage !== null) return Math.min(Math.max(1, askedPage), lastPage);
  const place = rows.findIndex(({ id }) => id === selectedId);
  return place < 0 ? 1 : Math.floor(place / MAPPING_PAGE_SIZE) + 1;
};

/** QT-93 b: after a deletion, the row above is selected, or the one below. */
export const getRowAfterRemoval = (rows: readonly TRowId[], removedId: string): string | null => {
  const place = rows.findIndex(({ id }) => id === removedId);
  if (place < 0) return null;
  return rows[place - 1]?.id ?? rows[place + 1]?.id ?? null;
};

/** QT-93 a: the row just saved is in sight: a filter it does not match goes back to its default. */
export const getFiltersShowing = (
  row: ICashFlowMapping,
  { q, direction, indicator }: TMappingFilters,
): Partial<Record<keyof TMappingFilters, null>> => {
  const code = row.indicator?.code ?? EXCLUDED_INDICATOR;
  const isShown = (filter: string, value: string): boolean =>
    filter === CASH_FLOW_FILTER_ALL || filter === value;
  return {
    ...(row.contraAccount.code.includes(q.trim()) ? {} : { q: null }),
    ...(isShown(direction, row.direction) ? {} : { direction: null }),
    ...(isShown(indicator, code) ? {} : { indicator: null }),
  };
};

/** Bảng 4.19a of a row to edit, or of a new one: every field is chosen. */
export const toFormValues = (row: ICashFlowMapping | null): ICashFlowMappingFormValues => ({
  direction: row?.direction ?? '',
  contraAccountId: row?.contraAccount.id ?? '',
  sampleEntryId: row?.sampleEntry?.id ?? '',
  indicatorId: row ? (row.indicator?.id ?? EXCLUDED_INDICATOR) : '',
});

/** The sample transactions in use, and the one the row holds even once stopped (issue #69). */
export const composeEntryChoices = (
  entries: readonly ICodedRef[],
  kept: ICodedRef | null,
): ICodedRef[] =>
  kept && !entries.some(({ id }) => id === kept.id)
    ? [...entries, kept].sort((a, b) => COLLATOR.compare(a.code, b.code))
    : [...entries];
