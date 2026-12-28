import {
  CONTROL_REASON_MAX_LENGTH,
  EControlSettingKey,
  IChangeCeoOptionInput,
  IChangeControlSettingInput,
  IControlSetting,
  IControlSettings,
  IPendingControlValue,
} from '@finny/shared';
import { applyDecorators } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  ValidateIf,
} from 'class-validator';
import { IsInstant } from '../../../common/decorators/is-instant.decorator';
import { trimText } from '../../../common/dto/transforms';

/** `null` is a version too, of a setting never saved; leaving it out is refused. */
const ExpectedVersion = (
  description = '`updatedAt` of the setting as it was read; `null` when it had none',
): PropertyDecorator =>
  applyDecorators(
    ApiProperty({
      type: String,
      format: 'date-time',
      nullable: true,
      description,
    }),
    ValidateIf((_input, value) => value !== null),
    IsInstant(),
  );

/**
 * Tham số bước 2, 3. The range is checked by the service (3a names the parameter); the reason is
 * the form's own up to 1.000 characters, or the send dialog's up to 500 (QT-83 g), each refused
 * by its own code (MSG-CHUNG-21), so the DTO does not check its length.
 */
export class ChangeControlSettingDto implements IChangeControlSettingInput {
  @ApiProperty()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  value!: number;

  @ApiProperty({ maxLength: CONTROL_REASON_MAX_LENGTH })
  @Transform(trimText)
  @IsString()
  reason!: string;

  @ApiPropertyOptional({ type: String, format: 'uuid', isArray: true })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsUUID('all', { each: true })
  evidenceFileIds?: string[];

  @ExpectedVersion()
  expectedUpdatedAt!: string | null;

  @ExpectedVersion(
    '`updatedAt` of the option "the CEO confirms a change of threshold" as it was read; `null` when it had none',
  )
  expectedConfirmationUpdatedAt!: string | null;
}

export class ChangeCeoOptionDto implements IChangeCeoOptionInput {
  @ApiProperty({ description: 'A switch is 1 for on, 0 for off' })
  @IsNumber({ allowNaN: false, allowInfinity: false })
  value!: number;

  @ExpectedVersion()
  expectedUpdatedAt!: string | null;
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

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  updatedAt!: string | null;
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
