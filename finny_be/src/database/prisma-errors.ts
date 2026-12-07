import { Prisma } from '@prisma/client';

/** P2002: a unique constraint rejected the write. */
export const isUniqueViolation = (error: unknown): boolean =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';

/**
 * P2034: the database aborted the transaction because it collided with a concurrent one
 * (a serialization failure or a deadlock). Nothing was written; running it again is the fix.
 */
export const isSerializationFailure = (error: unknown): boolean =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034';
