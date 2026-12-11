import { IApiResponse } from '@finny/shared';
import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
  StreamableFile,
} from '@nestjs/common';
import { Observable, map } from 'rxjs';
import { PaginatedResult } from '../dto/paginated-result';

@Injectable()
export class ResponseInterceptor<T> implements NestInterceptor<
  T,
  IApiResponse<unknown> | StreamableFile
> {
  intercept(
    _context: ExecutionContext,
    next: CallHandler<T>,
  ): Observable<IApiResponse<unknown> | StreamableFile> {
    return next.handle().pipe(
      map((result) => {
        // A file is its own answer: its bytes go out as they are.
        if (result instanceof StreamableFile) {
          return result;
        }
        if (result instanceof PaginatedResult) {
          return { success: true as const, data: result.items as unknown, meta: result.meta };
        }
        return { success: true as const, data: result as unknown };
      }),
    );
  }
}
