import { z } from 'zod';

import type { ICodedRef, IPaginationMeta, IUserRef } from '@finny/shared';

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

const paginationMetaSchema = z.object({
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
