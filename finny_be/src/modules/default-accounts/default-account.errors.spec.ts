import { EApiErrorCode } from '@finny/shared';
import { HttpStatus } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { toDefaultAccountWriteError } from './default-account.errors';

const uniqueError = (target: unknown) =>
  new Prisma.PrismaClientKnownRequestError('Rejected by the database', {
    code: 'P2002',
    clientVersion: 'test',
    meta: { modelName: 'DefaultAccount', target },
  });

describe('toDefaultAccountWriteError', () => {
  it.each([
    ['by name', 'default_accounts_scope_key'],
    ['by columns', ['companyId', 'voucherTypeId', 'transactionKind', 'lineRole']],
  ])('E16 answers 3a when the index on the scope refuses the save, %s', (_, target) => {
    const mapped = toDefaultAccountWriteError(uniqueError(target));

    expect(mapped instanceof AppException && [mapped.getStatus(), mapped.code]).toEqual([
      HttpStatus.CONFLICT,
      EApiErrorCode.DefaultAccountTaken,
    ]);
  });

  it('passes any other error on', () => {
    const error = new Error('down');
    expect(toDefaultAccountWriteError(error)).toBe(error);
  });
});
