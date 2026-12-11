import {
  ICreateUserInput,
  PHONE_MAX_LENGTH,
  PHONE_PATTERN,
  USER_NAME_MAX_LENGTH,
} from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, Matches, MaxLength, ValidateIf } from 'class-validator';
import { EmailField } from '../../../common/decorators/email-field.decorator';
import { trimText, trimTextOrNull } from '../../../common/dto/transforms';

/**
 * FIN-01 Bảng 4.4. No password and no role: the system makes up a temporary password (QT-04), and
 * roles are assigned per company afterwards. No department and no company either (QT-02, QT-19).
 */
export class CreateUserDto implements ICreateUserInput {
  @EmailField()
  email!: string;

  @ApiProperty({ maxLength: USER_NAME_MAX_LENGTH })
  @Transform(trimText)
  @IsString()
  @IsNotEmpty()
  @MaxLength(USER_NAME_MAX_LENGTH)
  name!: string;

  @ApiProperty({
    type: String,
    nullable: true,
    maxLength: PHONE_MAX_LENGTH,
    description: 'Digits and spaces only',
  })
  @Transform(trimTextOrNull)
  @ValidateIf((_object: object, value: unknown) => value !== null)
  @IsString()
  @MaxLength(PHONE_MAX_LENGTH)
  @Matches(PHONE_PATTERN)
  phone!: string | null;
}
