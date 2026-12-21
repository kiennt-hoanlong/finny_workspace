import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
  PayloadTooLargeException,
} from '@nestjs/common';
import { catchError, Observable, throwError } from 'rxjs';
import { payrollImportErrors } from './payroll-import.errors';

/**
 * Multer stops reading a file over its size limit with a 413. Placed before `FileInterceptor`, this
 * turns it into the refusal of any other file that is not the template (UC 4.16, 2a).
 */
@Injectable()
export class PayrollFileTooLargeInterceptor implements NestInterceptor {
  intercept(_context: ExecutionContext, next: CallHandler): Observable<unknown> {
    return next
      .handle()
      .pipe(
        catchError((error: unknown) =>
          throwError(() =>
            error instanceof PayloadTooLargeException
              ? payrollImportErrors.templateMismatch()
              : error,
          ),
        ),
      );
  }
}
