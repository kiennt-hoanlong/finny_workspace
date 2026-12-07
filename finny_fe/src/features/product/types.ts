import type { IPaginationMeta } from '@finny/shared';

export interface IProductFilter {
  page: number;
  q: string;
}

/** A paginated list once the response envelope is unwrapped (see `readResponse`). */
export interface IPaginatedResponse<TItem> {
  items: TItem[];
  meta: IPaginationMeta;
}

export type TProductViewMode = 'grid' | 'list';
