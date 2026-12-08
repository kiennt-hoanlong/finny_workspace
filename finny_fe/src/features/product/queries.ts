import { queryOptions } from '@tanstack/react-query';

import { getProductById, getProducts } from './api';

import type { IProductFilter } from './types';

export const productKeys = {
  all: ['products'] as const,
  lists: () => [...productKeys.all, 'list'] as const,
  list: (filter: IProductFilter) => [...productKeys.lists(), filter] as const,
  detail: (id: string) => [...productKeys.all, 'detail', id] as const,
};

export const productListOptions = (filter: IProductFilter) =>
  queryOptions({ queryKey: productKeys.list(filter), queryFn: async () => getProducts(filter) });

export const productDetailOptions = (id: string) =>
  queryOptions({ queryKey: productKeys.detail(id), queryFn: async () => getProductById(id) });
