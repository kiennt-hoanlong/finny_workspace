import { IMergePartnersInput, PARTNER_MERGE_SOURCES_MAX } from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { ArrayMaxSize, ArrayNotEmpty, ArrayUnique, IsArray, IsUUID } from 'class-validator';

export class MergePartnersDto implements IMergePartnersInput {
  @ApiProperty({
    type: [String],
    format: 'uuid',
    minItems: 1,
    maxItems: PARTNER_MERGE_SOURCES_MAX,
    description:
      'The partners merged into the one in the path. Each becomes MERGED and read-only; the one ' +
      'kept takes the active groups and the bank accounts it lacks.',
  })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(PARTNER_MERGE_SOURCES_MAX)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  sourceIds!: string[];
}
