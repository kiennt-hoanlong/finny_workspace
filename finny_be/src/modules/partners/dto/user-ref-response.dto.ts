import { IUserRef } from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';

/** `IUserRef` as a class, so Swagger can describe it. */
export class UserRefResponseDto implements IUserRef {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'Trần Thị Hạnh' })
  name!: string;
}
