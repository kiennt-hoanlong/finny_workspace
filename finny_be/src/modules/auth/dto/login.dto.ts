import { ApiProperty } from '@nestjs/swagger';
import { IsString, MinLength } from 'class-validator';
import { EmailField } from '../../../common/decorators/email-field.decorator';

export class LoginDto {
  @EmailField()
  email!: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  password!: string;
}
