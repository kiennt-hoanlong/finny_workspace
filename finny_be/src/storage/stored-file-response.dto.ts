import { IStoredFileRef } from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';

export class StoredFileResponseDto implements IStoredFileRef {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  fileName!: string;

  @ApiProperty()
  sizeBytes!: number;
}
