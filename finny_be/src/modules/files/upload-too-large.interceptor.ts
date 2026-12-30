import { EApiErrorCode, UPLOAD_FILE_NAME_MAX_LENGTH } from '@finny/shared';
import {
  CallHandler,
  ExecutionContext,
  HttpStatus,
  Injectable,
  NestInterceptor,
  PayloadTooLargeException,
} from '@nestjs/common';
import { catchError, Observable, throwError } from 'rxjs';
import { AppException } from '../../common/exceptions/app.exception';

/** Multer reads the name as latin1; browsers send it as UTF-8. */
export const readUploadedFileName = (name: string): string =>
  Buffer.from(name, 'latin1').toString('utf8').slice(0, UPLOAD_FILE_NAME_MAX_LENGTH);

/**
 * Multer stops reading a file one byte over the limit of its route with a 413. Placed before
 * `FileInterceptor`, this gives that refusal its code, so the form names the file that is over
 * (FIN-02 4.16 3l: 20 MB; FIN-13 4.17 2a: 10 MB).
 */
@Injectable()
export class UploadTooLargeInterceptor implements NestInterceptor {
  intercept(_context: ExecutionContext, next: CallHandler): Observable<unknown> {
    return next
      .handle()
      .pipe(
        catchError((error: unknown) =>
          throwError(() =>
            error instanceof PayloadTooLargeException
              ? new AppException(
                  HttpStatus.PAYLOAD_TOO_LARGE,
                  EApiErrorCode.UploadFileTooLarge,
                  'The file is over the limit of its route',
                )
              : error,
          ),
        ),
      );
  }
}
