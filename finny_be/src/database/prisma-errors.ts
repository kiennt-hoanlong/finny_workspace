import { Prisma } from '@prisma/client';

/** P2002: a unique constraint rejected the write. */
export const isUniqueViolation = (error: unknown): error is Prisma.PrismaClientKnownRequestError =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';

/**
 * The columns of the unique constraint behind a P2002, to tell apart the rules of one table (a
 * partner's code, its company). Empty for any other error.
 */
export const uniqueViolationFields = (error: unknown): string[] => {
  if (!isUniqueViolation(error)) {
    return [];
  }
  const target = error.meta?.target;
  if (Array.isArray(target)) {
    return target.filter((field): field is string => typeof field === 'string');
  }
  return typeof target === 'string' ? [target] : [];
};

/**
 * P2003 on the foreign key of `field`: the row the write points to does not exist. Prisma names the
 * constraint (`partners_internalCompanyId_fkey`), which holds the column name: in `constraint`
 * since Prisma 6, in `field_name` before.
 */
export const isForeignKeyViolation = (error: unknown, field: string): boolean => {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2003') {
    return false;
  }
  const names = [error.meta?.constraint, error.meta?.field_name];
  return names.some((name) => typeof name === 'string' && name.includes(field));
};

/**
 * P2034: the database aborted the transaction because it collided with a concurrent one
 * (a serialization failure or a deadlock). Nothing was written; running it again is the fix.
 */
export const isSerializationFailure = (error: unknown): boolean =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034';
