import { ACCOUNT_NAME_MAX_LENGTH, EManualControlLevel, IUpdateAccountInput } from '@finny/shared';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import { IsInstant } from '../../../common/decorators/is-instant.decorator';
import { OptionalNotNull } from '../../../common/decorators/optional-not-null.decorator';
import { trimText } from '../../../common/dto/transforms';
import { AccountSwitchesDto } from './account-fields';

/** "Sửa" (UC 4.2 luồng sửa). A field left out is left as it is. */
export class UpdateAccountDto extends AccountSwitchesDto implements IUpdateAccountInput {
  @ApiProperty({
    format: 'date-time',
    description: '`updatedAt` of the account the form was opened with: a newer one is refused',
  })
  @IsInstant()
  expectedUpdatedAt!: string;

  @ApiPropertyOptional({ maxLength: ACCOUNT_NAME_MAX_LENGTH })
  @OptionalNotNull()
  @Transform(trimText)
  @IsString()
  @MinLength(1)
  @MaxLength(ACCOUNT_NAME_MAX_LENGTH)
  name?: string;

  @ApiPropertyOptional({
    description: 'false lifts the lock: it needs unlockRegulationId and x-confirm-password',
  })
  @OptionalNotNull()
  @IsBoolean()
  postingLocked?: boolean;

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  unlockRegulationId?: string | null;

  @ApiPropertyOptional({
    enum: EManualControlLevel,
    description: 'A new level needs the change policy cell and x-confirm-password',
  })
  @OptionalNotNull()
  @IsEnum(EManualControlLevel)
  manualControlLevel?: EManualControlLevel;
}
