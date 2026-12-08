import { EUserRole } from '@finny/shared';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { EmailField } from '../../../common/decorators/email-field.decorator';
import { StrongPassword } from '../../../common/decorators/strong-password.decorator';

export class CreateUserDto {
  @EmailField()
  email!: string;

  @StrongPassword()
  password!: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name!: string;

  @ApiPropertyOptional({ enum: EUserRole, default: EUserRole.User })
  @IsOptional()
  @IsEnum(EUserRole)
  role?: EUserRole;
}
