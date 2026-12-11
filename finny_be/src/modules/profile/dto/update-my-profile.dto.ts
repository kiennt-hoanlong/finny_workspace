import { IUpdateMyProfileInput, PHONE_MAX_LENGTH, PHONE_PATTERN } from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsUUID, Matches, MaxLength, ValidateIf } from 'class-validator';

const isSet = (_: object, value: unknown): boolean => value !== null;

export class UpdateMyProfileDto implements IUpdateMyProfileInput {
  @ApiProperty({
    type: String,
    nullable: true,
    maxLength: PHONE_MAX_LENGTH,
    description: 'Digits and spaces only',
  })
  @ValidateIf(isSet)
  @IsString()
  @MaxLength(PHONE_MAX_LENGTH)
  @Matches(PHONE_PATTERN)
  phone!: string | null;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  @ValidateIf(isSet)
  @IsUUID()
  defaultCompanyId!: string | null;
}
