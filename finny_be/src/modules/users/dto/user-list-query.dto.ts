import {
  ECompanyRole,
  EMAIL_MAX_LENGTH,
  EUserAccountStatus,
  EUserListSortDirection,
  IUserListQuery,
  USER_LIST_PAGE_SIZE,
} from '@finny/shared';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';
import { trimText } from '../../../common/dto/transforms';

/** Search and filters of `GET /users` (FIN-01 Bảng 3.8). They all apply together. */
export class UserListQueryDto extends PaginationQueryDto implements IUserListQuery {
  @ApiPropertyOptional({ default: USER_LIST_PAGE_SIZE, minimum: 1, maximum: USER_LIST_PAGE_SIZE })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(USER_LIST_PAGE_SIZE)
  override limit: number = USER_LIST_PAGE_SIZE;

  @ApiPropertyOptional({
    maxLength: EMAIL_MAX_LENGTH,
    description: 'Part of the name, accents and case ignored, or part of the email.',
  })
  @IsOptional()
  @Transform(trimText)
  @IsString()
  @MaxLength(EMAIL_MAX_LENGTH)
  q?: string;

  @ApiPropertyOptional({ format: 'uuid', description: 'A department of the working company.' })
  @IsOptional()
  @IsUUID()
  departmentId?: string;

  @ApiPropertyOptional({ enum: ECompanyRole, description: 'A role held at the working company.' })
  @IsOptional()
  @IsEnum(ECompanyRole)
  role?: ECompanyRole;

  @ApiPropertyOptional({ enum: EUserAccountStatus })
  @IsOptional()
  @IsEnum(EUserAccountStatus)
  status?: EUserAccountStatus;

  @ApiPropertyOptional({
    enum: EUserListSortDirection,
    default: EUserListSortDirection.Asc,
    description: 'The order of the names, over the whole list.',
  })
  @IsOptional()
  @IsEnum(EUserListSortDirection)
  sortDirection?: EUserListSortDirection;
}
