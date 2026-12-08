import { PaginatedResult } from './paginated-result';

describe('PaginatedResult', () => {
  it('computes meta', () => {
    const result = new PaginatedResult(['a'], 45, { page: 2, limit: 20 });
    expect(result.meta).toEqual({ page: 2, limit: 20, total: 45, totalPages: 3 });
  });
});
