import { IUpdateUserInput } from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { IsISO8601, IsUUID, ValidateIf } from 'class-validator';
import { CreateUserDto } from './create-user.dto';

export class UpdateUserDto extends CreateUserDto implements IUpdateUserInput {
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  @ValidateIf((_object: object, value: unknown) => value !== null)
  @IsUUID()
  defaultCompanyId!: string | null;

  @ApiProperty({
    format: 'date-time',
    description:
      '`updatedAt` of the user the form was opened with: a save over a newer one is refused',
  })
  @IsISO8601({ strict: true })
  updatedAt!: string;
}
