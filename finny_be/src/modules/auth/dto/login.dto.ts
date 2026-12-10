import { LOGIN_PASSWORD_MAX_LENGTH } from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

// Far above the 254 characters an email may have: only keeps absurd inputs from being hashed.
const LOGIN_EMAIL_INPUT_MAX_LENGTH = 1024;

export class LoginDto {
  // Not validated as an email on purpose: a malformed one is answered like a wrong password, so the
  // answer never tells apart inputs (FIN-01 UC 4.1 step 2b).
  @ApiProperty({ example: 'qc@mindra.vn' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(LOGIN_EMAIL_INPUT_MAX_LENGTH)
  email!: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(LOGIN_PASSWORD_MAX_LENGTH)
  password!: string;
}
