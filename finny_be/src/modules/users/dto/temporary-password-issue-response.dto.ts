import { ApiProperty } from '@nestjs/swagger';
import { ICreatedUserView, ITemporaryPasswordIssueView } from '../user-admin.view';

/** The temporary password itself is never part of an answer: it only goes by email. */
export class TemporaryPasswordIssueResponseDto implements ITemporaryPasswordIssueView {
  @ApiProperty({ description: 'Where the temporary password was mailed' })
  email!: string;

  @ApiProperty()
  validUntil!: Date;

  @ApiProperty({
    description: '`false`: the mail server refused; a new temporary password is sent again later',
  })
  isMailed!: boolean;
}

export class CreatedUserResponseDto
  extends TemporaryPasswordIssueResponseDto
  implements ICreatedUserView
{
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;
}
