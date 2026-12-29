import {
  ENoticeGroup,
  ENoticeReason,
  ENoticeSort,
  ENoticeStatus,
  ESortOrder,
  INoticeListQuery,
  INoticeResendBatchRequest,
  NOTICE_LIST_PAGE_SIZE,
  NOTICE_SEARCH_MAX_LENGTH,
  NOTICE_SHARED_COMPANY,
} from '@finny/shared';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsEnum,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';

const UUID_OR_SHARED = new RegExp(
  `^(${NOTICE_SHARED_COMPANY}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$`,
  'i',
);

/** The search box and the filters of "Thông báo đã gửi" (FIN-04 UC-02, "Thông tin lưu"). */
export class NoticeListQueryDto extends PaginationQueryDto implements INoticeListQuery {
  @ApiPropertyOptional({
    default: NOTICE_LIST_PAGE_SIZE,
    minimum: 1,
    maximum: NOTICE_LIST_PAGE_SIZE,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(NOTICE_LIST_PAGE_SIZE)
  override limit: number = NOTICE_LIST_PAGE_SIZE;

  @ApiPropertyOptional({ maxLength: NOTICE_SEARCH_MAX_LENGTH })
  @IsOptional()
  @IsString()
  @MaxLength(NOTICE_SEARCH_MAX_LENGTH)
  q?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  recipientId?: string;

  @ApiPropertyOptional({ description: `A company id, or "${NOTICE_SHARED_COMPANY}" for none` })
  @IsOptional()
  @Matches(UUID_OR_SHARED)
  companyId?: string;

  @ApiPropertyOptional({ enum: ENoticeGroup })
  @IsOptional()
  @IsEnum(ENoticeGroup)
  group?: ENoticeGroup;

  @ApiPropertyOptional({ enum: ENoticeStatus })
  @IsOptional()
  @IsEnum(ENoticeStatus)
  status?: ENoticeStatus;

  @ApiPropertyOptional({ enum: ENoticeReason })
  @IsOptional()
  @IsEnum(ENoticeReason)
  reason?: ENoticeReason;

  @ApiPropertyOptional({ format: 'date', description: 'A day in Viet Nam, included' })
  @IsOptional()
  @IsISO8601({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  from?: string;

  @ApiPropertyOptional({ format: 'date', description: 'A day in Viet Nam, included' })
  @IsOptional()
  @IsISO8601({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  to?: string;

  @ApiPropertyOptional({ enum: ENoticeSort, default: ENoticeSort.CreatedAt })
  @IsOptional()
  @IsEnum(ENoticeSort)
  sort?: ENoticeSort;

  @ApiPropertyOptional({ enum: ESortOrder, default: ESortOrder.Desc })
  @IsOptional()
  @IsEnum(ESortOrder)
  order?: ESortOrder;
}

/** The rows ticked for "Gửi lại các dòng đã chọn". Their number is checked against the setting. */
export class NoticeResendBatchDto implements INoticeResendBatchRequest {
  @ApiProperty({ type: [String], format: 'uuid' })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique()
  @IsUUID(undefined, { each: true })
  noticeIds!: string[];
}
