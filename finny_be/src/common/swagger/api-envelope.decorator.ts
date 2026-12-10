import { applyDecorators, HttpStatus, Type } from '@nestjs/common';
import { ApiExtraModels, ApiResponse, getSchemaPath } from '@nestjs/swagger';
import { ApiErrorResponseDto } from './api-error-response.dto';
import { PaginationMetaDto } from './pagination-meta.dto';

interface IApiEnvelopeOptions {
  status?: HttpStatus;
  /** The route returns a `PaginatedResult`: `data` is the page and `meta` describes it. */
  paginated?: boolean;
  isArray?: boolean;
}

/**
 * Documents a success response as it leaves `ResponseInterceptor`: `{ success, data, meta? }`.
 * Every route that returns a body carries this. A route that answers 204 carries none.
 */
export const ApiEnvelope = (
  model: Type<unknown>,
  { status = HttpStatus.OK, paginated = false, isArray = false }: IApiEnvelopeOptions = {},
): MethodDecorator => {
  const item = { $ref: getSchemaPath(model) };
  return applyDecorators(
    ApiExtraModels(model, PaginationMetaDto),
    ApiResponse({
      status,
      schema: {
        type: 'object',
        required: paginated ? ['success', 'data', 'meta'] : ['success', 'data'],
        properties: {
          success: { type: 'boolean', enum: [true] },
          data: paginated || isArray ? { type: 'array', items: item } : item,
          ...(paginated ? { meta: { $ref: getSchemaPath(PaginationMetaDto) } } : {}),
        },
      },
    }),
  );
};

/** Documents the error statuses a route can answer with. They all share one body. */
export const ApiErrors = (...statuses: HttpStatus[]): MethodDecorator & ClassDecorator =>
  applyDecorators(...statuses.map((status) => ApiResponse({ status, type: ApiErrorResponseDto })));
