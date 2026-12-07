import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable, map } from 'rxjs';
import { PaginatedResult } from '../dto/paginated-result';
import { IApiResponse } from '../interfaces/api-response.interface';

@Injectable()
export class ResponseInterceptor<T> implements NestInterceptor<T, IApiResponse<unknown>> {
  intercept(_context: ExecutionContext, next: CallHandler<T>): Observable<IApiResponse<unknown>> {
    return next.handle().pipe(
      map((result) => {
        if (result instanceof PaginatedResult) {
          return { success: true as const, data: result.items as unknown, meta: result.meta };
        }
        return { success: true as const, data: result as unknown };
      }),
    );
  }
}
