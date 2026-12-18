import { EJournalEntryCopyKind } from '@finny/shared';
import { parseAsString, parseAsStringLiteral } from 'nuqs';

import type { inferParserType } from 'nuqs';

import type { IJournalEntryCopyQuery } from './types';

/**
 * URL state of "Thêm bút toán": the entry it is filled from, by "Nhân bản" or "Lập lại bút toán
 * đúng" (`copyJournalEntryPath`).
 */
export const newEntrySearchParams = {
  copyFrom: parseAsString,
  copyKind: parseAsStringLiteral(Object.values(EJournalEntryCopyKind)),
};

export type TNewEntryParams = inferParserType<typeof newEntrySearchParams>;

/** What to read the copy with; `null` for a form that starts empty. */
export const toEntryCopyQuery = ({
  copyFrom,
  copyKind,
}: TNewEntryParams): IJournalEntryCopyQuery | null =>
  copyFrom ? { id: copyFrom, copyKind: copyKind ?? EJournalEntryCopyKind.Duplicate } : null;
