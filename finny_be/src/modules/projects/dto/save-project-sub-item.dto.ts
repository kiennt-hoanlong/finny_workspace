import { PROJECT_SUB_ITEM_CODE_MAX_LENGTH, PROJECT_SUB_ITEM_NAME_MAX_LENGTH } from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { IsInstant } from '../../../common/decorators/is-instant.decorator';
import { trimText } from '../../../common/dto/transforms';

/**
 * "Thêm hạng mục con" and "Sửa" (Bảng 4.15b). The cost type may be left out here so that the
 * service answers 1e for it.
 */
export class SaveProjectSubItemDto {
  @ApiProperty({ maxLength: PROJECT_SUB_ITEM_CODE_MAX_LENGTH, example: 'GD' })
  @Transform(trimText)
  @IsString()
  @MaxLength(PROJECT_SUB_ITEM_CODE_MAX_LENGTH)
  code!: string;

  @ApiProperty({ maxLength: PROJECT_SUB_ITEM_NAME_MAX_LENGTH, example: 'Thiết kế giao diện' })
  @Transform(trimText)
  @IsString()
  @MaxLength(PROJECT_SUB_ITEM_NAME_MAX_LENGTH)
  name!: string;

  @ApiProperty({ format: 'uuid', description: 'An active expense item of level 2' })
  @IsOptional()
  @IsUUID()
  costTypeId?: string | null;
}

export class UpdateProjectSubItemDto extends SaveProjectSubItemDto {
  @ApiProperty({ format: 'date-time', description: '`updatedAt` of the sub item as it was read' })
  @IsInstant()
  expectedUpdatedAt!: string;
}
