export enum EProductStatus {
  Active = 'ACTIVE',
  Draft = 'DRAFT',
}

export interface IProduct {
  id: string;
  name: string;
  price: number;
  status: EProductStatus;
  createdAt: string;
}

export interface IProductFilter {
  page: number;
  q: string;
}

export interface IPaginatedResponse<TItem> {
  items: TItem[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export type TProductViewMode = 'grid' | 'list';
