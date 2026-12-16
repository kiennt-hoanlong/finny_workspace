import { EApiErrorCode, IApiErrorDetail, IApiErrorResponse, IApiFieldError } from '@finny/shared';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ApiFieldErrorDto implements IApiFieldError {
  @ApiProperty({ description: 'The key of the field in the request body' })
  field!: string;

  @ApiProperty({ enum: EApiErrorCode })
  code!: EApiErrorCode;

  @ApiProperty({ type: [String] })
  mentions!: string[];
}

export class ApiErrorDetailDto implements IApiErrorDetail {
  @ApiProperty({ description: 'Which rule is broken, out of the codes of that refusal' })
  code!: string;
}

/** `IApiErrorResponse` as a class, so Swagger can describe it. */
export class ApiErrorResponseDto implements IApiErrorResponse {
  @ApiProperty({ enum: [false] })
  success!: false;

  @ApiProperty({ example: 404 })
  statusCode!: number;

  @ApiProperty({ enum: EApiErrorCode, description: 'What went wrong, for code to branch on' })
  code!: EApiErrorCode;

  @ApiProperty({ description: 'English text for logs and developers' })
  message!: string;

  @ApiPropertyOptional({ type: [String], description: 'One entry per rejected field' })
  errors?: string[];

  @ApiPropertyOptional({
    type: [ApiFieldErrorDto],
    description: 'Every field that breaks a business rule, when `code` is `FIELDS_REJECTED`',
  })
  fieldErrors?: ApiFieldErrorDto[];

  @ApiPropertyOptional({
    type: [String],
    description: 'What the message of the refusal quotes, for the codes whose comment says so',
  })
  mentions?: string[];

  @ApiPropertyOptional({
    type: [ApiErrorDetailDto],
    description: 'Everything that is wrong, for the codes whose comment says so (`IJournalIssue`)',
  })
  details?: ApiErrorDetailDto[];

  @ApiPropertyOptional({ description: 'On a 429 that knows when it ends' })
  retryAfterSeconds?: number;

  @ApiPropertyOptional({
    description: 'On LOGIN_LOCK_STARTED: how many wrong passwords in a row started the lock',
  })
  failedAttempts?: number;

  @ApiProperty()
  path!: string;

  @ApiProperty({ format: 'date-time' })
  timestamp!: string;

  @ApiPropertyOptional()
  requestId?: string;
}
