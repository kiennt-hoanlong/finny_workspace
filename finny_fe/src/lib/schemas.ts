import { ADMIN_LIST_PAGE_SIZE, ERecordHistoryChange, ERecordHistoryField } from '@finny/shared';
import { z } from 'zod';

import type { ICodedRef, IPaginationMeta, IRecordHistoryEntry, IUserRef } from '@finny/shared';

/** A record named by its code: a company, a partner, an account... */
export const codedRefSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
}) satisfies z.ZodType<ICodedRef>;

export const userRefSchema = z.object({
  id: z.string(),
  name: z.string(),
}) satisfies z.ZodType<IUserRef>;

/** A paginated list once the response envelope is unwrapped (see `readResponse`). */
export interface IPaginatedResponse<TItem> {
  items: TItem[];
  meta: IPaginationMeta;
}

/** The `meta` of a list. A list that says more about itself extends it. */
export const paginationMetaSchema = z.object({
  page: z.number(),
  limit: z.number(),
  total: z.number(),
  totalPages: z.number(),
}) satisfies z.ZodType<IPaginationMeta>;

/** Schema of a paginated list of `item`. */
export const paginatedSchema = <TItem>(
  item: z.ZodType<TItem>,
): z.ZodType<IPaginatedResponse<TItem>> =>
  z.object({ items: z.array(item), meta: paginationMetaSchema });

/** Schema of a response without a body (204). */
export const emptyResponseSchema = z.null().transform(() => undefined);

/** The "Lịch sử thay đổi" of a record (FIN-01 QT-34 e), one page, newest first. */
export const recordHistoryPageSchema = paginatedSchema(
  z.object({
    id: z.string(),
    occurredAt: z.string(),
    actorName: z.string().nullable(),
    change: z.enum(ERecordHistoryChange),
    field: z.enum(ERecordHistoryField).nullable(),
    before: z.union([z.string(), z.boolean()]).nullable(),
    after: z.union([z.string(), z.boolean()]).nullable(),
    parentName: z.string().nullable(),
    followedCode: z.string().nullable(),
    companyName: z.string().nullable(),
    permissionCode: z.string().nullable(),
  }) satisfies z.ZodType<IRecordHistoryEntry>,
);

/** Days that narrow a history (`YYYY-MM-DD`, both included); `null` leaves that end open. */
export interface IHistoryRange {
  from: string | null;
  to: string | null;
}

/** A page of a history. */
export interface IHistoryPage {
  page: number;
  limit: number;
  /** The first row of the first page: what was written since is left out (`IRecordHistoryQuery`). */
  upTo?: string;
}

const FIRST_PAGE_OF_50: IHistoryPage = { page: 1, limit: ADMIN_LIST_PAGE_SIZE };

/** The query of a history route narrowed to `range`: the first page of 50, unless told otherwise. */
export const composeHistoryQuery = (
  { from, to }: IHistoryRange,
  { page, limit, upTo }: IHistoryPage = FIRST_PAGE_OF_50,
): string => {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (from) params.set('from', from);
  if (to) params.set('to', to);
  if (upTo) params.set('upTo', upTo);
  return params.toString();
};
