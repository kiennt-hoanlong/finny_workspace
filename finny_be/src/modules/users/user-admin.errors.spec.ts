import { EApiErrorCode } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { orEmailTaken } from './user-admin.errors';

const uniqueViolation = (target: string[]): Prisma.PrismaClientKnownRequestError =>
  new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: Prisma.prismaVersion.client,
    meta: { target },
  });

describe('orEmailTaken', () => {
  it('passes on what the save answers', async () => {
    await expect(orEmailTaken(() => Promise.resolve('saved'))).resolves.toBe('saved');
  });

  it('answers EMAIL_TAKEN when the unique index of the email refused the save', async () => {
    const refused = await orEmailTaken(() => Promise.reject(uniqueViolation(['email']))).catch(
      (error: unknown) => error,
    );

    expect(refused).toBeInstanceOf(AppException);
    expect((refused as AppException).code).toBe(EApiErrorCode.EmailTaken);
  });

  it('leaves any other unique violation of the transaction as it is', async () => {
    const other = uniqueViolation(['companyId', 'code']);

    await expect(orEmailTaken(() => Promise.reject(other))).rejects.toBe(other);
  });
});
