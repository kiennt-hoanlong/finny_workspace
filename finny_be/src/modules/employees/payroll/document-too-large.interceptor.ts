import { EApiErrorCode } from '@finny/shared';
import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
  PayloadTooLargeException,
} from '@nestjs/common';
import { catchError, Observable, throwError } from 'rxjs';
import { fieldError, fieldsRejected } from '../../../common/exceptions/fields-rejected';

/**
 * Multer stops reading a file over its size limit with a 413. Placed before `FileInterceptor`, this
 * turns it into the refusal of Đ2h on the "file" field, as for any other document it refuses.
 */
@Injectable()
export class DocumentTooLargeInterceptor implements NestInterceptor {
  intercept(_context: ExecutionContext, next: CallHandler): Observable<unknown> {
    return next
      .handle()
      .pipe(
        catchError((error: unknown) =>
          throwError(() =>
            error instanceof PayloadTooLargeException
              ? fieldsRejected([fieldError('file', EApiErrorCode.BankDocumentInvalid)])
              : error,
          ),
        ),
      );
  }
}
