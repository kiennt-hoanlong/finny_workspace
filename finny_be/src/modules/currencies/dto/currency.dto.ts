import {
  CURRENCY_CODE_PATTERN,
  CURRENCY_MAX_DECIMALS,
  CURRENCY_NAME_MAX_LENGTH,
  ECatalogStatus,
  ICreateCurrencyInput,
  ICurrency,
  IUpdateCurrencyInput,
} from '@finny/shared';
import { ApiProperty, ApiPropertyOptional, IntersectionType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { ExpectedVersionDto } from '../../../common/dto/expected-version.dto';
import { trimText } from '../../../common/dto/transforms';

/** Bảng 4.13a, but the code: what "Thêm" and "Sửa" both send. */
class CurrencyFieldsDto {
  @ApiProperty({ maxLength: CURRENCY_NAME_MAX_LENGTH, example: 'Đô la Mỹ' })
  @Transform(trimText)
  @IsString()
  @MinLength(1)
  @MaxLength(CURRENCY_NAME_MAX_LENGTH)
  name!: string;

  @ApiProperty({ minimum: 0, maximum: CURRENCY_MAX_DECIMALS, example: 2 })
  @IsInt()
  @Min(0)
  @Max(CURRENCY_MAX_DECIMALS)
  decimals!: number;

  @ApiProperty()
  @IsBoolean()
  isBase!: boolean;
}

/** "Sửa" (UC 4.13 bước 3). A code may be sent with it; another one is refused (issue #25 câu 3). */
export class UpdateCurrencyRequestDto
  extends IntersectionType(CurrencyFieldsDto, ExpectedVersionDto)
  implements IUpdateCurrencyInput
{
  @ApiPropertyOptional({ example: 'USD' })
  @IsOptional()
  @IsString()
  code?: string;
}

/** "Thêm loại tiền" (UC 4.13 bước 2, Bảng 4.13a). */
export class CreateCurrencyDto extends CurrencyFieldsDto implements ICreateCurrencyInput {
  @ApiProperty({ example: 'USD' })
  @IsString()
  @Matches(CURRENCY_CODE_PATTERN)
  code!: string;
}

export class CurrencyResponseDto implements ICurrency {
  @ApiProperty({ example: 'USD' })
  code!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  decimals!: number;

  @ApiProperty()
  isBase!: boolean;

  @ApiProperty({ enum: ECatalogStatus })
  status!: ECatalogStatus;

  @ApiProperty()
  isUsed!: boolean;

  @ApiProperty({ format: 'date-time' })
  updatedAt!: string;
}
