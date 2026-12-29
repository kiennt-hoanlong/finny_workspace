import { ApiProperty } from '@nestjs/swagger';
import { IsInstant } from '../decorators/is-instant.decorator';

/** What a write sends of the record it was made on: the body of an action, the query of a delete. */
export class ExpectedVersionDto {
  @ApiProperty({
    format: 'date-time',
    description: '`updatedAt` of the record as it was read: a newer one is refused',
  })
  @IsInstant()
  expectedUpdatedAt!: string;
}
