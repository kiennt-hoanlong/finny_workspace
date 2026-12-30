import { EApiErrorCode } from '@finny/shared';
import {
  CallHandler,
  ExecutionContext,
  HttpStatus,
  PayloadTooLargeException,
} from '@nestjs/common';
import { lastValueFrom, throwError } from 'rxjs';
import { AppException } from '../../common/exceptions/app.exception';
import { readUploadedFileName, UploadTooLargeInterceptor } from './upload-too-large.interceptor';

const run = (error: unknown): Promise<unknown> =>
  lastValueFrom(
    new UploadTooLargeInterceptor().intercept(
      {} as ExecutionContext,
      {
        handle: () => throwError(() => error),
      } as CallHandler,
    ),
  );

describe('UploadTooLargeInterceptor (FIN-01 mục 6 dòng 4, FIN-02 4.16 3l)', () => {
  it('answers a file over 20 MB with its own code', async () => {
    const error = await run(new PayloadTooLargeException()).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(AppException);
    expect((error as AppException).code).toBe(EApiErrorCode.UploadFileTooLarge);
    expect((error as AppException).getStatus()).toBe(HttpStatus.PAYLOAD_TOO_LARGE);
  });

  it('lets any other error through as it is', async () => {
    const other = new Error('boom');
    await expect(run(other)).rejects.toBe(other);
  });
});

describe('readUploadedFileName', () => {
  it('reads the UTF-8 name multer hands over as latin1, cut to 255 characters', () => {
    const latin1 = Buffer.from('xác-nhận.pdf', 'utf8').toString('latin1');
    expect(readUploadedFileName(latin1)).toBe('xác-nhận.pdf');
    expect(readUploadedFileName('a'.repeat(300))).toHaveLength(255);
  });

  it('cuts a long name before its extension (FIN-21 UC-05, field 4)', () => {
    expect(readUploadedFileName(`${'a'.repeat(300)}.pdf`)).toBe(`${'a'.repeat(251)}.pdf`);
    expect(readUploadedFileName(`${'a'.repeat(251)}.pdf`)).toBe(`${'a'.repeat(251)}.pdf`);
    expect(readUploadedFileName(`a.${'b'.repeat(300)}`)).toHaveLength(255);
  });
});
