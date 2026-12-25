import { Prisma } from '@prisma/client';
import {
  isForeignKeyViolation,
  isLockTimeout,
  isPoolTimeout,
  isSerializationFailure,
  isTransactionTimeout,
  isUniqueViolation,
  uniqueViolationFields,
} from './prisma-errors';

const prismaError = (
  code: string,
  meta?: Record<string, unknown>,
): Prisma.PrismaClientKnownRequestError =>
  new Prisma.PrismaClientKnownRequestError('Rejected by the database', {
    code,
    clientVersion: 'test',
    meta,
  });

/** What Prisma throws when one of its own queries fails in a way it has no code for. */
const engineError = (sqlState: string): Prisma.PrismaClientUnknownRequestError =>
  new Prisma.PrismaClientUnknownRequestError(
    `Error occurred during query execution: PostgresError { code: "${sqlState}", message: "..." }`,
    { clientVersion: 'test' },
  );

const rawError = (sqlState: string): Prisma.PrismaClientKnownRequestError =>
  prismaError('P2010', { code: sqlState });

describe('prisma errors', () => {
  it('tells the kind of a failed write by its code', () => {
    expect(isUniqueViolation(prismaError('P2002'))).toBe(true);
    expect(isUniqueViolation(prismaError('P2003'))).toBe(false);
    expect(isSerializationFailure(prismaError('P2034'))).toBe(true);
    expect(isUniqueViolation(new Error('P2002'))).toBe(false);
  });

  it('names the columns of the unique constraint that refused a write', () => {
    expect(
      uniqueViolationFields(prismaError('P2002', { target: ['partnerId', 'groupId'] })),
    ).toEqual(['partnerId', 'groupId']);
    expect(uniqueViolationFields(prismaError('P2002', { target: 'partners_code_key' }))).toEqual([
      'partners_code_key',
    ]);
    expect(uniqueViolationFields(prismaError('P2002'))).toEqual([]);
    expect(uniqueViolationFields(prismaError('P2003', { target: ['code'] }))).toEqual([]);
  });

  it('tells which foreign key points to a missing row', () => {
    // As Prisma 6 reports it, and as earlier versions did.
    const current = prismaError('P2003', { constraint: 'partners_internalCompanyId_fkey' });
    const earlier = prismaError('P2003', { field_name: 'partners_internalCompanyId_fkey (index)' });

    expect(isForeignKeyViolation(current, 'internalCompanyId')).toBe(true);
    expect(isForeignKeyViolation(earlier, 'internalCompanyId')).toBe(true);
    expect(isForeignKeyViolation(current, 'createdById')).toBe(false);
    expect(
      isForeignKeyViolation(
        prismaError('P2002', { constraint: 'internalCompanyId' }),
        'internalCompanyId',
      ),
    ).toBe(false);
  });

  it.each([
    ['a collision on a query of Prisma', prismaError('P2034'), true],
    ['a serialization failure on raw SQL', rawError('40001'), true],
    ['a deadlock on raw SQL', rawError('40P01'), true],
    ['a deadlock on a query of Prisma', engineError('40P01'), true],
    ['a lock timeout', engineError('55P03'), false],
    ['another failure of raw SQL', rawError('23505'), false],
    ['any other error', new Error('40P01'), false],
  ])('tells whether to run the transaction again after %s', (_case, error, expected) => {
    expect(isSerializationFailure(error)).toBe(expected);
  });

  it.each([
    ['on raw SQL', rawError('55P03'), true],
    ['on a query of Prisma', engineError('55P03'), true],
    ['of another kind', engineError('57014'), false],
    ['that is a deadlock', rawError('40P01'), false],
  ])('tells a wait for a lock given up: a failure %s', (_case, error, expected) => {
    expect(isLockTimeout(error)).toBe(expected);
  });

  it('tells a transaction that ran past its time', () => {
    expect(isTransactionTimeout(prismaError('P2028'))).toBe(true);
    expect(isTransactionTimeout(prismaError('P2034'))).toBe(false);
  });

  it('tells a pool with no connection left', () => {
    expect(isPoolTimeout(prismaError('P2024'))).toBe(true);
    expect(isPoolTimeout(prismaError('P2028'))).toBe(false);
  });
});
