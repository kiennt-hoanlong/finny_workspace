import { EManualControlLevel } from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';

/** The control level "Sửa" is about to save (issue #5). */
export class AccountRaiseQueryDto {
  @ApiProperty({ enum: EManualControlLevel })
  @IsEnum(EManualControlLevel)
  level!: EManualControlLevel;
}
