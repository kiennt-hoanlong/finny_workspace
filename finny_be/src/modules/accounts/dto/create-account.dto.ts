import {
  ACCOUNT_CODE_MAX_LENGTH,
  ACCOUNT_CODE_PATTERN,
  ACCOUNT_NAME_MAX_LENGTH,
  EAccountScope,
  EAccountType,
  EBalanceNature,
  EManualControlLevel,
  ICreateAccountInput,
} from '@finny/shared';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { OptionalNotNull } from '../../../common/decorators/optional-not-null.decorator';
import { trimText } from '../../../common/dto/transforms';
import { AccountSwitchesDto } from './account-fields';

/**
 * "Thêm tài khoản con" (UC 4.2, Bảng 4.2). An own account belongs to the working company: the
 * company is never taken from the body.
 */
export class CreateAccountDto extends AccountSwitchesDto implements ICreateAccountInput {
  @ApiProperty({ enum: EAccountScope })
  @IsEnum(EAccountScope)
  scope!: EAccountScope;

  @ApiPropertyOptional({ format: 'uuid', nullable: true, description: 'Required for own (4c)' })
  @IsOptional()
  @IsUUID()
  parentId?: string | null;

  @ApiProperty({ maxLength: ACCOUNT_CODE_MAX_LENGTH, example: '64171' })
  @Transform(trimText)
  @IsString()
  @Matches(ACCOUNT_CODE_PATTERN)
  @MaxLength(ACCOUNT_CODE_MAX_LENGTH)
  code!: string;

  @ApiProperty({ maxLength: ACCOUNT_NAME_MAX_LENGTH, example: 'Phí sàn thương mại điện tử' })
  @Transform(trimText)
  @IsString()
  @MinLength(1)
  @MaxLength(ACCOUNT_NAME_MAX_LENGTH)
  name!: string;

  @ApiProperty({ enum: EAccountType })
  @IsEnum(EAccountType)
  type!: EAccountType;

  @ApiProperty({ enum: EBalanceNature })
  @IsEnum(EBalanceNature)
  balanceNature!: EBalanceNature;

  @ApiPropertyOptional({ description: 'Defaults to false (Bảng 4.2 row 19)' })
  @OptionalNotNull()
  @IsBoolean()
  postingLocked?: boolean;

  @ApiPropertyOptional({
    enum: EManualControlLevel,
    description: "Left out: the parent's level. Another level needs the change policy cell",
  })
  @OptionalNotNull()
  @IsEnum(EManualControlLevel)
  manualControlLevel?: EManualControlLevel;

  @ApiPropertyOptional({ description: 'Sent again after the 4d question was answered "Thêm"' })
  @OptionalNotNull()
  @IsBoolean()
  acknowledgeParentEntries?: boolean;

  @ApiPropertyOptional({
    description: 'Sent again after the 4e warning, whichever button was chosen (QT-12)',
  })
  @OptionalNotNull()
  @IsBoolean()
  acknowledgeMissingRegulation?: boolean;

  @ApiPropertyOptional({ description: '4e: "Khai báo quy chế" was chosen, not "Vẫn lưu"' })
  @OptionalNotNull()
  @IsBoolean()
  isDeclaringRegulation?: boolean;
}
