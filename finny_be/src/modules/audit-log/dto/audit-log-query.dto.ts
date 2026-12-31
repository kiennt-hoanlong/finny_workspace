import {
  AUDIT_LOG_PAGE_SIZE,
  AUDIT_SHARED_COMPANY,
  AUDIT_SUBJECT_SEARCH_MAX_LENGTH,
  AUDIT_SYSTEM_ACTOR,
  AUDIT_TRACE_ID_MAX_LENGTH,
  EAuditAction,
  EAuditLogSort,
  EAuditLogSortDirection,
  EAuditModule,
  EAuditObjectType,
  EAuditSource,
  IAuditLogQuery,
} from '@finny/shared';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';
import { trimText } from '../../../common/dto/transforms';

const DAY = /^\d{4}-\d{2}-\d{2}$/;
/** A whole number above zero of at most 18 digits; leading zeros count for nothing (filter 9). */
const SEQ = /^(?=\d{1,18}$)0*[1-9]\d*$/;
const ID_MAX_LENGTH = 64;
/**
 * Far above the limit of each box: the service refuses a text over its own limit under a code of
 * its own (MSG-CHUNG-21), which a `MaxLength` at that limit would hide behind the common one.
 */
const TEXT_GUARD_LENGTH = 1000;

/** The filters, the order and the page of the list "Nhật ký truy cập" (FIN-21 UC-02). */
export class AuditLogQueryDto extends PaginationQueryDto implements IAuditLogQuery {
  @ApiPropertyOptional({ default: AUDIT_LOG_PAGE_SIZE, minimum: 1, maximum: AUDIT_LOG_PAGE_SIZE })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(AUDIT_LOG_PAGE_SIZE)
  override limit: number = AUDIT_LOG_PAGE_SIZE;

  @ApiPropertyOptional({ format: 'date', description: 'First day included, in Vietnam time' })
  @IsOptional()
  @Matches(DAY)
  @IsISO8601({ strict: true })
  from?: string;

  @ApiPropertyOptional({ format: 'date', description: 'Last day included, in Vietnam time' })
  @IsOptional()
  @Matches(DAY)
  @IsISO8601({ strict: true })
  to?: string;

  @ApiPropertyOptional({ description: `A company id, or "${AUDIT_SHARED_COMPANY}"` })
  @IsOptional()
  @IsString()
  @MaxLength(ID_MAX_LENGTH)
  companyId?: string;

  @ApiPropertyOptional({ description: `A user id, or "${AUDIT_SYSTEM_ACTOR}"` })
  @IsOptional()
  @IsString()
  @MaxLength(ID_MAX_LENGTH)
  actorId?: string;

  @ApiPropertyOptional({ enum: EAuditModule })
  @IsOptional()
  @IsEnum(EAuditModule)
  module?: EAuditModule;

  @ApiPropertyOptional({ enum: EAuditAction })
  @IsOptional()
  @IsEnum(EAuditAction)
  action?: EAuditAction;

  @ApiPropertyOptional({ enum: EAuditObjectType })
  @IsOptional()
  @IsEnum(EAuditObjectType)
  objectType?: EAuditObjectType;

  @ApiPropertyOptional({ maxLength: AUDIT_TRACE_ID_MAX_LENGTH, description: 'The whole trace id' })
  @IsOptional()
  @Transform(trimText)
  @IsString()
  @MaxLength(TEXT_GUARD_LENGTH)
  traceId?: string;

  @ApiPropertyOptional({
    maxLength: AUDIT_SUBJECT_SEARCH_MAX_LENGTH,
    description: 'Part of the code or the name of the record, accents and case ignored',
  })
  @IsOptional()
  @Transform(trimText)
  @IsString()
  @MaxLength(TEXT_GUARD_LENGTH)
  subject?: string;

  @ApiPropertyOptional({ description: 'The number of one line: the other filters are left aside' })
  @IsOptional()
  @Matches(SEQ)
  seq?: string;

  @ApiPropertyOptional({ enum: EAuditSource })
  @IsOptional()
  @IsEnum(EAuditSource)
  source?: EAuditSource;

  @ApiPropertyOptional({ enum: EAuditLogSort, default: EAuditLogSort.OccurredAt })
  @IsOptional()
  @IsEnum(EAuditLogSort)
  sort?: EAuditLogSort;

  @ApiPropertyOptional({ enum: EAuditLogSortDirection, default: EAuditLogSortDirection.Desc })
  @IsOptional()
  @IsEnum(EAuditLogSortDirection)
  direction?: EAuditLogSortDirection;
}
