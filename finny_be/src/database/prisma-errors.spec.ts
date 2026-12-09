import { Prisma } from '@prisma/client';
import {
  isForeignKeyViolation,
  isSerializationFailure,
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
});
