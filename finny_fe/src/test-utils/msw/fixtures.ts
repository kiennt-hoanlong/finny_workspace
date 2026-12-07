import { EProductStatus } from '@finny/shared';

import type { IProduct } from '@finny/shared';

// Import from the types file, not the feature barrel: jest.setup loads this before any
// test-level jest.mock(), so pulling in components here would bypass those mocks.
import type { IPaginatedResponse } from '@/features/product/types';

export const productFixture: IProduct = {
  id: 'p-1',
  name: 'Sample product 1',
  price: 10,
  status: EProductStatus.Active,
  createdAt: '2026-01-01T00:00:00.000Z',
};

export const productPageFixture: IPaginatedResponse<IProduct> = {
  items: [productFixture, { ...productFixture, id: 'p-2', name: 'Sample product 2' }],
  meta: { page: 1, limit: 5, total: 2, totalPages: 1 },
};
