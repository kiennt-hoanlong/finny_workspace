import { apiClient } from '@/lib';

import type { TCreateProductInput } from './schemas';
import type { IPaginatedResponse, IProduct, IProductFilter } from './types';

/** Limits shared with the backend DTOs. */
export const PRODUCT_PAGE_SIZE = 5;
export const PRODUCT_TEXT_MAX_LENGTH = 100;

export const getProducts = async ({
  page,
  q,
}: IProductFilter): Promise<IPaginatedResponse<IProduct>> => {
  // The page comes from the URL: keep a hand-edited value inside what the backend accepts.
  const query = new URLSearchParams({
    page: String(Math.max(page, 1)),
    limit: String(PRODUCT_PAGE_SIZE),
    q: q.slice(0, PRODUCT_TEXT_MAX_LENGTH),
  });
  return apiClient(`/products?${query.toString()}`);
};

export const getProductById = async (id: string): Promise<IProduct> =>
  apiClient(`/products/${encodeURIComponent(id)}`);

export const createProduct = async (input: TCreateProductInput): Promise<IProduct> =>
  apiClient('/products', { method: 'POST', body: JSON.stringify(input) });
