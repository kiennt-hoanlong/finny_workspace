import { IChangePasswordInput, LOGIN_PASSWORD_MAX_LENGTH } from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { StrongPassword } from '../../../common/decorators/strong-password.decorator';

export class ChangePasswordDto implements IChangePasswordInput {
  // Only its length is checked, as at login: the policy may be younger than the password.
  @ApiProperty({ maxLength: LOGIN_PASSWORD_MAX_LENGTH })
  @IsString()
  @IsNotEmpty()
  @MaxLength(LOGIN_PASSWORD_MAX_LENGTH)
  currentPassword!: string;

  @StrongPassword()
  newPassword!: string;
}
