import { EApiErrorCode } from '@finny/shared';
import {
  BadRequestException,
  ExecutionContext,
  HttpStatus,
  PayloadTooLargeException,
} from '@nestjs/common';
import { firstValueFrom, Observable, of, throwError } from 'rxjs';
import { AppException } from '../../../common/exceptions/app.exception';
import { DocumentTooLargeInterceptor } from './document-too-large.interceptor';

const run = (handled: () => Observable<unknown>): Promise<unknown> =>
  firstValueFrom(
    new DocumentTooLargeInterceptor().intercept({} as ExecutionContext, { handle: handled }),
  );

describe('DocumentTooLargeInterceptor', () => {
  it('answers a file over 20 MB with the code of every upload route (R48, MSG-CHUNG-29)', async () => {
    const refusal: unknown = await run(() =>
      throwError(() => new PayloadTooLargeException('File too large')),
    ).catch((error: unknown) => error);

    expect(refusal).toBeInstanceOf(AppException);
    expect(refusal).toMatchObject({ code: EApiErrorCode.UploadFileTooLarge });
    expect((refusal as AppException).getStatus()).toBe(HttpStatus.PAYLOAD_TOO_LARGE);
  });

  it('lets any other error through as it is', async () => {
    const error = new BadRequestException('Unexpected field');

    await expect(run(() => throwError(() => error))).rejects.toBe(error);
  });

  it('lets an upload within the limit through', async () => {
    await expect(run(() => of({ id: 'doc' }))).resolves.toEqual({ id: 'doc' });
  });
});
