import {
  EProductStatus,
  ICreateProductInput,
  PRODUCT_NAME_MAX_LENGTH,
  PRODUCT_NAME_MIN_LENGTH,
} from '@finny/shared';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Max,
  MaxLength,
  MinLength,
} from 'class-validator';

/** Largest value of the `Decimal(12, 2)` column. */
const MAX_PRICE = 9_999_999_999.99;

export class CreateProductDto implements ICreateProductInput {
  @ApiProperty({ minLength: PRODUCT_NAME_MIN_LENGTH, maxLength: PRODUCT_NAME_MAX_LENGTH })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(PRODUCT_NAME_MIN_LENGTH)
  @MaxLength(PRODUCT_NAME_MAX_LENGTH)
  name!: string;

  @ApiProperty({ example: 12.5 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  @Max(MAX_PRICE)
  price!: number;

  @ApiPropertyOptional({ enum: EProductStatus, default: EProductStatus.Draft })
  @IsOptional()
  @IsEnum(EProductStatus)
  status?: EProductStatus;
}
