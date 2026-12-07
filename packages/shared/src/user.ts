export const EUserRole = {
  User: 'USER',
  Admin: 'ADMIN',
} as const;

export type EUserRole = (typeof EUserRole)[keyof typeof EUserRole];

/** A user as the API returns it. Dates are ISO strings. */
export interface IUser {
  id: string;
  email: string;
  name: string;
  role: EUserRole;
  emailVerifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
}
