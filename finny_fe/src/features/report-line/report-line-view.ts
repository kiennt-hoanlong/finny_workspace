import {
  EReportTemplate,
  foldSearchText,
  getReportLineTitle,
  OPENING_CASH_LINE_CODE,
} from '@finny/shared';

import type { IAccountView, IReportLine, IReportLineAccount } from '@finny/shared';

import type { TTreeNodeKind } from '@mindra-ui';

import type { IReportLineAccountFormValues } from './schemas';
import type { TReportLineFilter } from './search-params';

export interface IReportLineRow {
  line: IReportLine;
  depth: number;
  kind: TTreeNodeKind;
}

interface IReportLineView {
  search: string;
  filter: TReportLineFilter;
  closedIds: ReadonlySet<string>;
}

export const isOpeningCashLine = ({ template, code }: IReportLine): boolean =>
  template === EReportTemplate.B03 && code === OPENING_CASH_LINE_CODE;

/** QT-91 c: a total has its formula, line 60 of B03 follows B01: neither waits for a row. */
export const isLineUnassigned = (line: IReportLine): boolean =>
  !line.isTotal && line.accountCount === 0 && !isOpeningCashLine(line);

const FILTERS: Record<TReportLineFilter, (line: IReportLine) => boolean> = {
  all: () => true,
  unassigned: isLineUnassigned,
  total: ({ isTotal }) => isTotal,
  negative: ({ isNegative }) => isNegative,
};

/** The ids of a line and of those above it. */
const getLineage = (line: IReportLine, byId: ReadonlyMap<string, IReportLine>): string[] => {
  const parent = line.parentId === null ? undefined : byId.get(line.parentId);
  return parent ? [line.id, ...getLineage(parent, byId)] : [line.id];
};

/**
 * The rows of the tree (4.5 bước 2, QT-24 e): the lines come in the order of the statement, each
 * after the one above it. A search or a filter keeps the lines above what it finds, and opens them.
 */
export const getReportLineRows = (
  lines: readonly IReportLine[],
  { search, filter, closedIds }: IReportLineView,
): IReportLineRow[] => {
  const byId = new Map(lines.map((line) => [line.id, line]));
  const branchIds = new Set(lines.flatMap(({ parentId }) => (parentId === null ? [] : [parentId])));
  const folded = foldSearchText(search);
  const isNarrowed = folded !== '' || filter !== 'all';
  const isFound = (line: IReportLine): boolean =>
    FILTERS[filter](line) && foldSearchText(`${line.code} ${line.name}`).includes(folded);
  const keptIds = new Set(lines.filter(isFound).flatMap((line) => getLineage(line, byId)));

  return lines.flatMap((line): IReportLineRow[] => {
    const above = getLineage(line, byId).slice(1);
    const isHidden = !isNarrowed && above.some((id) => closedIds.has(id));
    if (!keptIds.has(line.id) || isHidden) return [];
    const isClosed = !isNarrowed && closedIds.has(line.id);
    const branchKind = isClosed ? 'collapsed' : 'expanded';
    return [{ line, depth: above.length, kind: branchIds.has(line.id) ? branchKind : 'leaf' }];
  });
};

/** "134 Phải thu theo tiến độ hợp đồng xây dựng": the code stands for the number of the statement. */
export const composeLineText = ({ code, name }: IReportLine): string =>
  `${code} ${getReportLineTitle(name)}`;

/** What the form reads of an account. */
export type TAccountRow = Pick<IAccountView, 'id' | 'code' | 'parentId'>;

/** The number of an account, then of those above it: a term follows the account above. */
export const getAccountChain = (accounts: readonly TAccountRow[], id: string): string[] => {
  const account = accounts.find((row) => row.id === id);
  if (!account) return [];
  return [account.code, ...getAccountChain(accounts, account.parentId ?? '')];
};

/** Bảng 4.5 of a row to edit, or of a new one: every field is chosen. */
export const toFormValues = (row: IReportLineAccount | null): IReportLineAccountFormValues => ({
  accountId: row?.account?.id ?? '',
  method: row?.method ?? '',
  contraAccountId: row?.contraAccount?.id ?? '',
  sign: row?.sign ?? '',
  term: row?.term ?? '',
});
