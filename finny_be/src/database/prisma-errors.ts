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

/** How the engine words a failure it has no code for: `PostgresError { code: "40P01", ... }`. */
const SQLSTATE_IN_MESSAGE = /PostgresError \{ code: "([0-9A-Z]{5})"/;

/**
 * The SQLSTATE of a failure Prisma gives no code of its own: P2010 carries it for raw SQL; on one of
 * its own queries it is only in the message.
 */
const readSqlState = (error: unknown): string | null => {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2010') {
    return typeof error.meta?.code === 'string' ? error.meta.code : null;
  }
  return error instanceof Prisma.PrismaClientUnknownRequestError
    ? (SQLSTATE_IN_MESSAGE.exec(error.message)?.[1] ?? null)
    : null;
};

const SERIALIZATION_FAILURE = '40001';
const DEADLOCK_DETECTED = '40P01';
const LOCK_NOT_AVAILABLE = '55P03';
const QUERY_CANCELED = '57014';

/**
 * The database aborted the transaction because it collided with a concurrent one: a serialization
 * failure, which Prisma calls P2034 on its own queries, or a deadlock. Nothing was written; running
 * it again is the fix.
 */
export const isSerializationFailure = (error: unknown): boolean => {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
    return true;
  }
  const state = readSqlState(error);
  return state === SERIALIZATION_FAILURE || state === DEADLOCK_DETECTED;
};

/** A statement gave up waiting for a row another transaction holds (`lock_timeout`). */
export const isLockTimeout = (error: unknown): boolean =>
  readSqlState(error) === LOCK_NOT_AVAILABLE;

/** The database stopped a statement that ran for too long (`statement_timeout`). */
export const isStatementTimeout = (error: unknown): boolean =>
  readSqlState(error) === QUERY_CANCELED;

/**
 * P2028: an interactive transaction did not start, or ran past its `timeout`, and was rolled back.
 */
export const isTransactionTimeout = (error: unknown): boolean =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2028';

/** P2024: every connection of the pool stayed taken for longer than `pool_timeout`. */
export const isPoolTimeout = (error: unknown): boolean =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2024';
