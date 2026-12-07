import { IPaginationMeta } from '../interfaces/api-response.interface';
import { PaginationQueryDto } from './pagination-query.dto';

export class PaginatedResult<T> {
  readonly meta: IPaginationMeta;

  constructor(
    readonly items: T[],
    total: number,
    query: Pick<PaginationQueryDto, 'page' | 'limit'>,
  ) {
    this.meta = {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    };
  }
}
