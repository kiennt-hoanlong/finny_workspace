import { IUploadedStoredFile } from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';

class DuplicateFileResponseDto {
  @ApiProperty({ format: 'uuid' })
  storedFileId!: string;

  @ApiProperty()
  fileName!: string;
}

/** The answer of every upload route (FIN-13 model). */
export class UploadedFileResponseDto implements IUploadedStoredFile {
  @ApiProperty({ format: 'uuid' })
  storedFileId!: string;

  @ApiProperty()
  fileName!: string;

  @ApiProperty()
  byteSize!: number;

  @ApiProperty({
    type: DuplicateFileResponseDto,
    nullable: true,
    description: 'A file of the same content the company already keeps (FIN-21 QT-16)',
  })
  duplicateOf!: DuplicateFileResponseDto | null;
}
