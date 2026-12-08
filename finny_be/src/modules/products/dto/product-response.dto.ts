import { EProductStatus } from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { IProductView } from '../products.service';

/** `IProductView` as a class, so Swagger can describe it. */
export class ProductResponseDto implements IProductView {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ example: 12.5 })
  price!: number;

  @ApiProperty({ enum: EProductStatus })
  status!: EProductStatus;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: Date;
}
