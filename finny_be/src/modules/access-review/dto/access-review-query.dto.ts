import {
  ADMIN_LIST_PAGE_SIZE,
  ECompanyRole,
  EMAIL_MAX_LENGTH,
  ELoginAttemptResult,
  ELoginMethod,
  EReviewAccountStatus,
  ESessionState,
  IAccessReviewQuery,
  ILoginAttemptReviewQuery,
  ISessionReviewQuery,
} from '@finny/shared';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';
import { parseBooleanFlag, trimText } from '../../../common/dto/transforms';

/** Every long list of FIN-01 shows 50 rows a page. */
class ReviewPageQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    default: ADMIN_LIST_PAGE_SIZE,
    minimum: 1,
    maximum: ADMIN_LIST_PAGE_SIZE,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(ADMIN_LIST_PAGE_SIZE)
  override limit: number = ADMIN_LIST_PAGE_SIZE;
}

/** The search and the filters of "Rà soát quyền" (UC 4.12, step 2). */
export class AccessReviewQueryDto extends ReviewPageQueryDto implements IAccessReviewQuery {
  @ApiPropertyOptional({
    maxLength: EMAIL_MAX_LENGTH,
    description: 'Part of the name, accents and case ignored, or part of the email.',
  })
  @IsOptional()
  @Transform(trimText)
  @IsString()
  @MaxLength(EMAIL_MAX_LENGTH)
  q?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  companyId?: string;

  @ApiPropertyOptional({ enum: ECompanyRole })
  @IsOptional()
  @IsEnum(ECompanyRole)
  role?: ECompanyRole;

  @ApiPropertyOptional({ enum: EReviewAccountStatus })
  @IsOptional()
  @IsEnum(EReviewAccountStatus)
  accountStatus?: EReviewAccountStatus;

  @ApiPropertyOptional({ description: '"Chỉ hiện dòng cần chú ý"' })
  @IsOptional()
  @Transform(parseBooleanFlag)
  @IsBoolean()
  onlyAttention?: boolean;
}

export class SessionReviewQueryDto extends ReviewPageQueryDto implements ISessionReviewQuery {
  @ApiPropertyOptional({ format: 'uuid', description: 'Only the sessions of this user' })
  @IsOptional()
  @IsUUID()
  userId?: string;

  @ApiPropertyOptional({ enum: ESessionState, description: 'Left out: every state' })
  @IsOptional()
  @IsEnum(ESessionState)
  state?: ESessionState;
}

export class LoginAttemptReviewQueryDto
  extends ReviewPageQueryDto
  implements ILoginAttemptReviewQuery
{
  @ApiPropertyOptional({ format: 'date-time' })
  @IsOptional()
  @IsISO8601()
  from?: string;

  @ApiPropertyOptional({ format: 'date-time' })
  @IsOptional()
  @IsISO8601()
  to?: string;

  @ApiPropertyOptional({ description: 'Part of the email as typed' })
  @IsOptional()
  @IsString()
  @MaxLength(254)
  email?: string;

  @ApiPropertyOptional({ enum: ELoginMethod })
  @IsOptional()
  @IsEnum(ELoginMethod)
  method?: ELoginMethod;

  @ApiPropertyOptional({ enum: ELoginAttemptResult })
  @IsOptional()
  @IsEnum(ELoginAttemptResult)
  result?: ELoginAttemptResult;
}
