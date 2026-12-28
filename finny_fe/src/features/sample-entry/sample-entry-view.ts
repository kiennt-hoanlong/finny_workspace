import {
  EApiErrorCode,
  ECatalogStatus,
  ECatalogStatusFilter,
  EEntryAmountMethod,
} from '@finny/shared';

import { SAMPLE_ENTRY_PAGE_SIZE } from './config';

import type {
  ICashFlowTarget,
  ISampleEntry,
  ISampleEntryCashFlowPreviewInput,
  ISampleEntryInput,
  ISampleEntryRef,
} from '@finny/shared';
import type { TFunction } from 'i18next';

import type { TSampleEntryFormValues, TSampleEntryLineFormValues } from './schemas';
import type { TSampleEntrySortKey, TSortDirection } from './search-params';

const COLLATOR = new Intl.Collator('vi', { numeric: true, sensitivity: 'base' });

/** The text a column sorts by. */
const SORT_VALUES: Record<TSampleEntrySortKey, (entry: ISampleEntry) => string> = {
  code: ({ code }) => code,
  name: ({ name }) => name,
  voucherType: ({ voucherType }) => voucherType?.name ?? '',
  expenseItem: ({ expenseItem }) => expenseItem?.code ?? '',
  cashFlowTargets: ({ cashFlowTargets }) =>
    cashFlowTargets.map(({ indicator }) => indicator?.code ?? '').join(' '),
  lineCount: ({ lines }) => String(lines.length),
  origin: ({ isSeeded }) => (isSeeded ? '0' : '1'),
  status: ({ status }) => status,
};

/** FIN-02 mục 2.3 dòng 7: the rows by the column pressed, ties by code. */
export const sortSampleEntries = (
  rows: readonly ISampleEntry[],
  key: TSampleEntrySortKey,
  direction: TSortDirection,
): ISampleEntry[] => {
  const sign = direction === 'asc' ? 1 : -1;
  const valueOf = SORT_VALUES[key];
  return [...rows].sort(
    (a, b) => sign * COLLATOR.compare(valueOf(a), valueOf(b)) || COLLATOR.compare(a.code, b.code),
  );
};

const clampPage = (page: number, total: number): number =>
  Math.min(Math.max(1, page), Math.max(1, Math.ceil(total / SAMPLE_ENTRY_PAGE_SIZE)));

/** A catalogue row or an account as the screen names it: "6427 Chi phí dịch vụ mua ngoài". */
export const composeRefText = (ref: ISampleEntryRef | null): string =>
  ref ? `${ref.code} ${ref.name}` : '';

/** Bảng 4.11a dòng 7: "02 Tiền chi trả…", "Không tính" or "Chưa phân loại" (issue #71). */
export const composeCashFlowText = (
  t: TFunction<'sampleEntry'>,
  { classification, indicator }: ICashFlowTarget,
): string => (indicator ? composeRefText(indicator) : t(`cashFlow.${classification}`));

/** What the preview asks: the lines with both accounts chosen; none of them asks nothing. */
export const composeCashFlowPreviewInput = (
  sampleEntryId: string | null,
  lines: readonly Pick<TSampleEntryLineFormValues, 'debitAccountId' | 'creditAccountId'>[],
): ISampleEntryCashFlowPreviewInput | null => {
  const complete = lines
    .filter(
      ({ debitAccountId, creditAccountId }) => debitAccountId !== '' && creditAccountId !== '',
    )
    .map(({ debitAccountId, creditAccountId }) => ({ debitAccountId, creditAccountId }));
  return complete.length === 0 ? null : { sampleEntryId, lines: complete };
};

/** The rows of one page, the first page being 1. */
export const getSampleEntryPage = (rows: readonly ISampleEntry[], page: number): ISampleEntry[] =>
  rows.slice((page - 1) * SAMPLE_ENTRY_PAGE_SIZE, page * SAMPLE_ENTRY_PAGE_SIZE);

/** QT-93 a: without a page asked, the list opens on the page of the selected row. */
export const resolveSampleEntryPage = (
  askedPage: number | null,
  sortedRows: readonly ISampleEntry[],
  selectedId: string | null,
): number => {
  if (askedPage !== null) return clampPage(askedPage, sortedRows.length);
  const place = sortedRows.findIndex(({ id }) => id === selectedId);
  return place < 0 ? 1 : Math.floor(place / SAMPLE_ENTRY_PAGE_SIZE) + 1;
};

/** QT-93 b: after a deletion, the row above is selected, or the one below. */
export const getRowAfterRemoval = (
  rows: readonly Pick<ISampleEntry, 'id'>[],
  removedId: string,
): string | null => {
  const place = rows.findIndex(({ id }) => id === removedId);
  if (place < 0) return null;
  return rows[place - 1]?.id ?? rows[place + 1]?.id ?? null;
};

/**
 * QT-93 a: the row stays on the list after a change of status. A filter on the old status moves
 * to the new one; "Tất cả" still holds it.
 */
export const getStatusFilterAfter = (
  filter: ECatalogStatusFilter,
  status: ECatalogStatus,
): ECatalogStatusFilter => (filter === ECatalogStatusFilter.All ? filter : status);

/**
 * 4.11 bước 3: "Thêm dòng" numbers the line after the largest number. One typed wrong (empty, not
 * whole) does not count.
 */
export const composeNextLineNo = (lineNos: readonly number[]): number =>
  Math.max(0, ...lineNos.filter(Number.isInteger)) + 1;

export const EMPTY_SAMPLE_ENTRY_FORM: TSampleEntryFormValues = {
  code: '',
  name: '',
  voucherTypeId: '',
  expenseItemId: '',
  description: '',
  keywords: '',
  lines: [],
};

/** The form of "Sửa", filled from the entry. */
export const toSampleEntryFormValues = (entry: ISampleEntry): TSampleEntryFormValues => ({
  code: entry.code,
  name: entry.name,
  voucherTypeId: entry.voucherType?.id ?? '',
  expenseItemId: entry.expenseItem?.id ?? '',
  description: entry.description ?? '',
  keywords: entry.keywords ?? '',
  lines: entry.lines.map((line) => ({
    lineNo: line.lineNo,
    debitAccountId: line.debitAccount.id,
    creditAccountId: line.creditAccount.id,
    // Bảng 4.11b dòng 4: left empty is "Tự nhập", the one box offering it.
    amountMethod:
      line.amountMethod === null || line.amountMethod === EEntryAmountMethod.Manual
        ? ''
        : line.amountMethod,
    description: line.description ?? '',
  })),
});

const orNull = (value: string): string | null => (value.trim() === '' ? null : value.trim());

/** What "Lưu" sends: an empty select or text as none. */
export const toSampleEntryInput = (values: TSampleEntryFormValues): ISampleEntryInput => ({
  code: values.code.trim(),
  name: values.name.trim(),
  voucherTypeId: orNull(values.voucherTypeId),
  expenseItemId: orNull(values.expenseItemId),
  description: orNull(values.description),
  keywords: orNull(values.keywords),
  lines: values.lines.map((line) => ({
    lineNo: line.lineNo,
    debitAccountId: orNull(line.debitAccountId),
    creditAccountId: orNull(line.creditAccountId),
    amountMethod: line.amountMethod === '' ? null : line.amountMethod,
    description: orNull(line.description),
  })),
});

/** A row of a catalogue the form may offer: `isChoice` once it is in use (and shared, for accounts). */
export interface ISampleEntryChoiceRow extends ISampleEntryRef {
  isChoice: boolean;
}

/**
 * The rows a select of the form offers, by code: those in use (QT-04: shared accounts in use;
 * QT-02 b: voucher types and expense items in use), and those the entry already holds, so a stopped
 * one stays on an entry saved before.
 */
export const composeChoices = (
  rows: readonly ISampleEntryChoiceRow[],
  kept: readonly ISampleEntryRef[],
): ISampleEntryRef[] => {
  const keptIds = new Set(kept.map(({ id }) => id));
  return rows
    .filter(({ id, isChoice }) => isChoice || keptIds.has(id))
    .map(({ id, code, name }) => ({ id, code, name }))
    .sort((a, b) => COLLATOR.compare(a.code, b.code));
};

/** The accounts the lines of an entry hold, each once. */
export const getLineAccountRefs = (entry: ISampleEntry | null): ISampleEntryRef[] => {
  const refs = new Map<string, ISampleEntryRef>();
  entry?.lines.forEach(({ debitAccount, creditAccount }) => {
    refs.set(debitAccount.id, debitAccount);
    refs.set(creditAccount.id, creditAccount);
  });
  return [...refs.values()];
};

export type TSampleEntryAction = 'edit' | 'deactivate' | 'reactivate' | 'delete';

interface ISampleEntryCells {
  canUpdate: boolean;
  canDelete: boolean;
}

/** 4.11 điều kiện kích hoạt: each button shows with its cell of FIN-02 at an active company. */
export const getSampleEntryActions = (
  entry: ISampleEntry,
  { canUpdate, canDelete }: ISampleEntryCells,
): TSampleEntryAction[] => {
  const status = entry.status === ECatalogStatus.Active ? 'deactivate' : 'reactivate';
  return [
    ...(canUpdate ? (['edit'] as const) : []),
    ...(canDelete ? ([status, 'delete'] as const) : []),
  ];
};

/** The flowchart of 4.11 decides Xóa 2a, then 2b, before the question is asked. */
export const getSampleEntryDeleteRefusal = (
  entry: ISampleEntry,
): typeof EApiErrorCode.SampleEntrySeeded | typeof EApiErrorCode.SampleEntryInUse | null => {
  if (entry.isSeeded) return EApiErrorCode.SampleEntrySeeded;
  return entry.isUsed ? EApiErrorCode.SampleEntryInUse : null;
};

/** Issue #59: a preloaded entry, or one an entry or a cash flow mapping uses, keeps its code. */
export const isSampleEntryCodeLocked = ({ isSeeded, isUsed }: ISampleEntry): boolean =>
  isSeeded || isUsed;
