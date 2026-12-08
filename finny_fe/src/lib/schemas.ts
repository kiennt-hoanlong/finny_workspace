import { z } from 'zod';

import type { IPaginationMeta } from '@finny/shared';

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
