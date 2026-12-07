import { PRODUCT_SEARCH_MAX_LENGTH } from '@finny/shared';

import { apiClient } from '@/lib';

import { productPageSchema, productSchema } from './schemas';

import type { IProduct } from '@finny/shared';

import type { IPaginatedResponse } from '@/lib';

import type { TCreateProductInput } from './schemas';
import type { IProductFilter } from './types';

export const PRODUCT_PAGE_SIZE = 5;

export const getProducts = async ({
  page,
  q,
}: IProductFilter): Promise<IPaginatedResponse<IProduct>> => {
  // The page comes from the URL: keep a hand-edited value inside what the backend accepts.
  const query = new URLSearchParams({
    page: String(Math.max(page, 1)),
    limit: String(PRODUCT_PAGE_SIZE),
    q: q.slice(0, PRODUCT_SEARCH_MAX_LENGTH),
  });
  return apiClient(`/products?${query.toString()}`, productPageSchema);
};

export const getProductById = async (id: string): Promise<IProduct> =>
  apiClient(`/products/${encodeURIComponent(id)}`, productSchema);

export const createProduct = async (input: TCreateProductInput): Promise<IProduct> =>
  apiClient('/products', productSchema, { method: 'POST', body: JSON.stringify(input) });
