import { applyDecorators, HttpStatus, Type } from '@nestjs/common';
import { ApiExtraModels, ApiResponse, getSchemaPath } from '@nestjs/swagger';
import { ApiErrorResponseDto } from './api-error-response.dto';
import { PaginationMetaDto } from './pagination-meta.dto';

interface IApiEnvelopeOptions {
  status?: HttpStatus;
  /** The route returns a `PaginatedResult`: `data` is the page and `meta` describes it. */
  paginated?: boolean;
  isArray?: boolean;
  /** `data` may be `null`: the thing asked for does not exist, and that is an answer. */
  nullable?: boolean;
  /** A page whose `meta` says more than `PaginationMetaDto`, such as the totals of a ledger. */
  meta?: Type<unknown>;
}

/**
 * Documents a success response as it leaves `ResponseInterceptor`: `{ success, data, meta? }`.
 * Every route that returns a body carries this. A route that answers 204 carries none.
 */
export const ApiEnvelope = (
  model: Type<unknown>,
  {
    status = HttpStatus.OK,
    paginated = false,
    isArray = false,
    nullable = false,
    meta = PaginationMetaDto,
  }: IApiEnvelopeOptions = {},
): MethodDecorator => {
  const item = { $ref: getSchemaPath(model) };
  // OpenAPI 3.0 lets a reference be null only through `allOf`.
  const single = nullable ? { allOf: [item], nullable: true } : item;
  return applyDecorators(
    ApiExtraModels(model, meta),
    ApiResponse({
      status,
      schema: {
        type: 'object',
        required: paginated ? ['success', 'data', 'meta'] : ['success', 'data'],
        properties: {
          success: { type: 'boolean', enum: [true] },
          data: paginated || isArray ? { type: 'array', items: item } : single,
          ...(paginated ? { meta: { $ref: getSchemaPath(meta) } } : {}),
        },
      },
    }),
  );
};

/** Documents the error statuses a route can answer with. They all share one body. */
export const ApiErrors = (...statuses: HttpStatus[]): MethodDecorator & ClassDecorator =>
  applyDecorators(...statuses.map((status) => ApiResponse({ status, type: ApiErrorResponseDto })));
