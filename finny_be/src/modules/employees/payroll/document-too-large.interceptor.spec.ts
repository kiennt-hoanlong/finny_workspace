import { EApiErrorCode } from '@finny/shared';
import { BadRequestException, ExecutionContext, PayloadTooLargeException } from '@nestjs/common';
import { firstValueFrom, Observable, of, throwError } from 'rxjs';
import { AppException } from '../../../common/exceptions/app.exception';
import { DocumentTooLargeInterceptor } from './document-too-large.interceptor';

const run = (handled: () => Observable<unknown>): Promise<unknown> =>
  firstValueFrom(
    new DocumentTooLargeInterceptor().intercept({} as ExecutionContext, { handle: handled }),
  );

describe('DocumentTooLargeInterceptor', () => {
  it('answers a file over 20 MB with the refusal of Đ2h on "file" (R14)', async () => {
    const refusal = run(() => throwError(() => new PayloadTooLargeException('File too large')));

    await expect(refusal).rejects.toBeInstanceOf(AppException);
    await expect(refusal).rejects.toMatchObject({
      fieldErrors: [{ field: 'file', code: EApiErrorCode.BankDocumentInvalid, mentions: [] }],
    });
  });

  it('lets any other error through as it is', async () => {
    const error = new BadRequestException('Unexpected field');

    await expect(run(() => throwError(() => error))).rejects.toBe(error);
  });

  it('lets an upload within the limit through', async () => {
    await expect(run(() => of({ id: 'doc' }))).resolves.toEqual({ id: 'doc' });
  });
});
