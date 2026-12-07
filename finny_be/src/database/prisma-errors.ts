import { Prisma } from '@prisma/client';

/** P2002: a unique constraint rejected the write. */
export const isUniqueViolation = (error: unknown): boolean =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
