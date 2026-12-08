import { IUser } from '@finny/shared';
import { Prisma } from '@prisma/client';

/** `IUser` before it is written as JSON, where dates become strings. */
export interface IUserView extends Omit<IUser, 'emailVerifiedAt' | 'createdAt' | 'updatedAt'> {
  emailVerifiedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * The only columns a user response may carry. Queries select exactly these, so a column added to
 * the table later stays private until it is listed here.
 */
export const USER_VIEW_SELECT = {
  id: true,
  email: true,
  name: true,
  role: true,
  emailVerifiedAt: true,
  createdAt: true,
  updatedAt: true,
} as const satisfies Prisma.UserSelect;
