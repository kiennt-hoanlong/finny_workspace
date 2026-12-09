import { ICodedRef } from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';

/** `ICodedRef` as a class, so Swagger can describe it. */
export class CodedRefResponseDto implements ICodedRef {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  code!: string;

  @ApiProperty()
  name!: string;
}
