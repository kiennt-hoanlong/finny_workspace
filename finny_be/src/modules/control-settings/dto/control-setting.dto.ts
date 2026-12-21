import {
  CONTROL_REASON_MAX_LENGTH,
  EControlSettingKey,
  IChangeCeoOptionInput,
  IChangeControlSettingInput,
  IControlSetting,
  IControlSettings,
  IPendingControlValue,
} from '@finny/shared';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { trimText } from '../../../common/dto/transforms';

/**
 * Tham số bước 2, 3. The range is checked by the service (3a names the parameter); the reason is
 * the form's own up to 1.000 characters, or the send dialog's up to 500 (QT-83 g).
 */
export class ChangeControlSettingDto implements IChangeControlSettingInput {
  @ApiProperty()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  value!: number;

  @ApiProperty({ maxLength: CONTROL_REASON_MAX_LENGTH })
  @Transform(trimText)
  @IsString()
  @MaxLength(CONTROL_REASON_MAX_LENGTH)
  reason!: string;

  @ApiPropertyOptional({ type: String, format: 'uuid', isArray: true })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsUUID('all', { each: true })
  evidenceFileIds?: string[];
}

export class ChangeCeoOptionDto implements IChangeCeoOptionInput {
  @ApiProperty({ description: 'A switch is 1 for on, 0 for off' })
  @IsNumber({ allowNaN: false, allowInfinity: false })
  value!: number;
}

class PendingControlValueDto implements IPendingControlValue {
  @ApiProperty({ format: 'uuid' })
  requestId!: string;

  @ApiProperty()
  value!: number;

  @ApiProperty()
  canWithdraw!: boolean;
}

class ControlSettingResponseDto implements IControlSetting {
  @ApiProperty({ enum: EControlSettingKey })
  key!: EControlSettingKey;

  @ApiProperty()
  value!: number;

  @ApiPropertyOptional({ type: PendingControlValueDto, nullable: true })
  pending!: PendingControlValueDto | null;
}

export class ControlSettingsResponseDto implements IControlSettings {
  @ApiProperty({ type: ControlSettingResponseDto, isArray: true })
  parameters!: ControlSettingResponseDto[];

  @ApiProperty({ type: ControlSettingResponseDto, isArray: true })
  ceoOptions!: ControlSettingResponseDto[];

  @ApiProperty()
  requiresCeoConfirmation!: boolean;

  @ApiProperty()
  canEditCeoOptions!: boolean;
}
