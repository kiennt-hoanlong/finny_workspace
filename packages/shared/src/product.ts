/**
 * A const object, not a TS `enum`: its type is the union of the values, so it is checked against
 * the enum Prisma generates on the backend. Adding a value on one side only stops the build.
 */
export const EProductStatus = {
  Active: 'ACTIVE',
  Draft: 'DRAFT',
} as const;

export type EProductStatus = (typeof EProductStatus)[keyof typeof EProductStatus];

export const PRODUCT_NAME_MIN_LENGTH = 2;
export const PRODUCT_NAME_MAX_LENGTH = 100;
/** Longest search text (`q`) the list endpoint accepts. */
export const PRODUCT_SEARCH_MAX_LENGTH = 100;

/** A product as the API returns it. JSON has no date type: `createdAt` is an ISO 8601 string. */
export interface IProduct {
  id: string;
  name: string;
  price: number;
  status: EProductStatus;
  createdAt: string;
}

/** Body of `POST /products`. The backend sets `status` to draft when it is left out. */
export interface ICreateProductInput {
  name: string;
  price: number;
  status?: EProductStatus;
}
