import { ACCOUNT_NAME_MAX_LENGTH, EManualControlLevel, IUpdateAccountInput } from '@finny/shared';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { Equals, IsEnum, IsString, MaxLength, MinLength } from 'class-validator';
import { OptionalNotNull } from '../../../common/decorators/optional-not-null.decorator';
import { trimText } from '../../../common/dto/transforms';
import { AccountSwitchesDto } from './account-fields';

/** "Sửa" (UC 4.2 luồng sửa). A field left out is left as it is. */
export class UpdateAccountDto extends AccountSwitchesDto implements IUpdateAccountInput {
  @ApiPropertyOptional({ maxLength: ACCOUNT_NAME_MAX_LENGTH })
  @OptionalNotNull()
  @Transform(trimText)
  @IsString()
  @MinLength(1)
  @MaxLength(ACCOUNT_NAME_MAX_LENGTH)
  name?: string;

  @ApiPropertyOptional({
    enum: [true],
    description: 'Only locks here: unlocking needs a regulation (3a, a later story)',
  })
  @OptionalNotNull()
  @Equals(true)
  postingLocked?: true;

  @ApiPropertyOptional({ enum: EManualControlLevel, description: 'Needs the change policy cell' })
  @OptionalNotNull()
  @IsEnum(EManualControlLevel)
  manualControlLevel?: EManualControlLevel;
}
