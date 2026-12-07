import { EProductStatus, PRODUCT_NAME_MIN_LENGTH } from '@finny/shared';
import { z } from 'zod';

import { paginatedSchema } from '@/lib';

import type { ICreateProductInput, IProduct } from '@finny/shared';

/**
 * Error messages are i18n keys (namespace `common`), translated at render time.
 * `satisfies`: what the form produces must stay a valid body for the backend.
 */
export const createProductSchema = z.object({
  name: z.string().trim().min(PRODUCT_NAME_MIN_LENGTH, { error: 'validation.min' }),
  price: z.number({ error: 'validation.required' }).positive({ error: 'validation.positive' }),
  status: z.enum(EProductStatus),
}) satisfies z.ZodType<ICreateProductInput>;

export type TCreateProductInput = z.infer<typeof createProductSchema>;

export const productFilterSchema = z.object({
  page: z.coerce.number().int().min(1).catch(1),
  q: z.string().trim().catch(''),
});

/** Backend responses are external data: parse them, keep only the fields we use. */
export const productSchema = z.object({
  id: z.string(),
  name: z.string(),
  price: z.number(),
  status: z.enum(EProductStatus),
  createdAt: z.string(),
}) satisfies z.ZodType<IProduct>;

export const productPageSchema = paginatedSchema(productSchema);
