import { EApiErrorCode } from '@finny/shared';
import { HttpStatus } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { toVoucherTypeWriteError } from './voucher-type.errors';

const knownError = (code: string, meta?: Record<string, unknown>) =>
  new Prisma.PrismaClientKnownRequestError('Rejected by the database', {
    code,
    clientVersion: 'test',
    meta,
  });

const engineError = (sqlState: string) =>
  new Prisma.PrismaClientUnknownRequestError(
    `Error occurred during query execution: PostgresError { code: "${sqlState}", message: "..." }`,
    { clientVersion: 'test' },
  );

const answerOf = (error: unknown) => {
  const mapped = toVoucherTypeWriteError(error, ' PC ');
  return mapped instanceof AppException
    ? [mapped.getStatus(), mapped.code, mapped.mentions]
    : mapped;
};

describe('toVoucherTypeWriteError', () => {
  it.each([
    ['the index on the code', ['code']],
    ['the index on the code, by name', ['voucher_types_code_key']],
    // Prisma names an expression index by the expression Postgres reports, not by the index.
    ['the index ignoring case and spaces', ['upper(btrim(code::text))']],
    ['the index ignoring case and spaces, by name', 'voucher_types_code_ci_key'],
  ])('answers 3a when %s refuses the write (QT-43 a)', (_, target) => {
    expect(answerOf(knownError('P2002', { modelName: 'VoucherType', target }))).toEqual([
      HttpStatus.CONFLICT,
      EApiErrorCode.VoucherTypeCodeTaken,
      ['PC'],
    ]);
  });

  it.each([
    ['a statement waited too long for the type', engineError('55P03')],
    ['the transaction ran past its timeout', knownError('P2028')],
  ])('answers that the books are busy when %s', (_, error) => {
    expect(answerOf(error)).toEqual([HttpStatus.CONFLICT, EApiErrorCode.LedgerBusy]);
  });

  it('leaves any other failure as it is', () => {
    const other = knownError('P2002', { target: ['voucherTypeId', 'companyId'] });
    const plain = new Error('boom');

    expect(toVoucherTypeWriteError(other, 'PC')).toBe(other);
    expect(toVoucherTypeWriteError(plain, 'PC')).toBe(plain);
  });
});
