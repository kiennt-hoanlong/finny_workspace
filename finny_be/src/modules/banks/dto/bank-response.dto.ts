import { IBank } from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';

/** `IBank` as a class, so Swagger can describe it. */
export class BankResponseDto implements IBank {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'VCB', description: 'The code of the VietQR bank list.' })
  code!: string;

  @ApiProperty({ example: 'Ngân hàng TMCP Ngoại Thương Việt Nam', description: 'The full name.' })
  name!: string;

  @ApiProperty({ example: 'Vietcombank', description: 'The name people use.' })
  shortName!: string;

  @ApiProperty({ type: String, nullable: true, example: 'BFTVVNVX' })
  swiftCode!: string | null;
}
