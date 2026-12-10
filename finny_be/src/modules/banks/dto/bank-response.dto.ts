import { IBank } from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';

/** `IBank` as a class, so Swagger can describe it. */
export class BankResponseDto implements IBank {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'VCB', description: 'The code of the VietQR bank list.' })
  code!: string;

  @ApiProperty({ example: 'Vietcombank' })
  name!: string;
}
