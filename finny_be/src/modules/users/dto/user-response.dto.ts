import { EUserRole } from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { IUserView } from '../user.view';

/** `IUserView` as a class, so Swagger can describe it. */
export class UserResponseDto implements IUserView {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'user@example.com' })
  email!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ enum: EUserRole })
  role!: EUserRole;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  emailVerifiedAt!: Date | null;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: Date;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt!: Date;
}
