import { ADMIN_LIST_PAGE_SIZE, EEmployeeStatus, IEmployeeListQuery } from '@finny/shared';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';
import { parseBooleanFlag } from '../../../common/dto/transforms';

/** `GET /employees` (Bảng 3.8): paged by 50, a search, and the filters of the list. */
export class ListEmployeesQueryDto extends PaginationQueryDto implements IEmployeeListQuery {
  @ApiPropertyOptional({ default: ADMIN_LIST_PAGE_SIZE, minimum: 1, maximum: ADMIN_LIST_PAGE_SIZE })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(ADMIN_LIST_PAGE_SIZE)
  override limit: number = ADMIN_LIST_PAGE_SIZE;

  @ApiPropertyOptional({ enum: EEmployeeStatus })
  @IsOptional()
  @IsIn(Object.values(EEmployeeStatus))
  status?: EEmployeeStatus;

  @ApiPropertyOptional({ maxLength: 200, description: 'Part of a code or a name' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  q?: string;

  @ApiPropertyOptional({ format: 'uuid', description: 'A department of the working company' })
  @IsOptional()
  @IsUUID()
  departmentId?: string;

  @ApiPropertyOptional({ description: '"Có ngày nghỉ việc"' })
  @IsOptional()
  @Transform(parseBooleanFlag)
  @IsBoolean()
  hasResignationDate?: boolean;

  @ApiPropertyOptional({ description: '"Chưa nối tài khoản"' })
  @IsOptional()
  @Transform(parseBooleanFlag)
  @IsBoolean()
  isUnlinked?: boolean;

  @ApiPropertyOptional({ description: '"Thiếu số CCCD"' })
  @IsOptional()
  @Transform(parseBooleanFlag)
  @IsBoolean()
  isMissingCitizenId?: boolean;
}
