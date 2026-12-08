import { ApiProperty } from '@nestjs/swagger';
import { IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { EmailField } from '../../../common/decorators/email-field.decorator';
import { StrongPassword } from '../../../common/decorators/strong-password.decorator';

export class RegisterDto {
  @EmailField()
  email!: string;

  @StrongPassword()
  password!: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name!: string;

  @ApiProperty({ example: '123456', description: 'Code emailed by /auth/register/request-otp' })
  @Matches(/^\d{6}$/, { message: 'otp must be a 6-digit code' })
  otp!: string;
}
