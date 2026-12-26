import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
  PayloadTooLargeException,
} from '@nestjs/common';
import { catchError, Observable, throwError } from 'rxjs';
import { documentTooLarge } from './bank-documents.service';

/**
 * Multer stops reading a file over its size limit with a 413. Placed before `FileInterceptor`, this
 * gives that refusal its code, so the form names the file over 20 MB (Đ2h, MSG-CHUNG-29).
 */
@Injectable()
export class DocumentTooLargeInterceptor implements NestInterceptor {
  intercept(_context: ExecutionContext, next: CallHandler): Observable<unknown> {
    return next
      .handle()
      .pipe(
        catchError((error: unknown) =>
          throwError(() =>
            error instanceof PayloadTooLargeException ? documentTooLarge() : error,
          ),
        ),
      );
  }
}
