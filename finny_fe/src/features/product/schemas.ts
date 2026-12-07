import { z } from 'zod';

import { EProductStatus } from './types';

/** Error messages are i18n keys (namespace `common`), translated at render time. */
export const createProductSchema = z.object({
  name: z.string().trim().min(2, { error: 'validation.min' }),
  price: z.number({ error: 'validation.required' }).positive({ error: 'validation.positive' }),
  status: z.enum(EProductStatus),
});

export type TCreateProductInput = z.infer<typeof createProductSchema>;

export const productFilterSchema = z.object({
  page: z.coerce.number().int().min(1).catch(1),
  q: z.string().trim().catch(''),
});
