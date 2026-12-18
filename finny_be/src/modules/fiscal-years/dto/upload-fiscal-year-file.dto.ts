import { FISCAL_YEAR_FILE_NAME_MAX_LENGTH, IUploadFiscalYearFileInput } from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBase64, IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';
import { trimText } from '../../../common/dto/transforms';

/**
 * A file of a fiscal year, of any type. Its size is not limited here: a file over 20 MB is
 * answered by its own code (5g, 3e), not as a field of the wrong shape.
 */
export class UploadFiscalYearFileDto implements IUploadFiscalYearFileInput {
  @ApiProperty({ maxLength: FISCAL_YEAR_FILE_NAME_MAX_LENGTH, example: 'thong-bao.pdf' })
  @Transform(trimText)
  @IsString()
  @MinLength(1)
  @MaxLength(FISCAL_YEAR_FILE_NAME_MAX_LENGTH)
  fileName!: string;

  @ApiProperty({ format: 'byte', description: 'The bytes of the file, 20 MB at most' })
  @IsString()
  @IsNotEmpty()
  @IsBase64()
  contentBase64!: string;
}
