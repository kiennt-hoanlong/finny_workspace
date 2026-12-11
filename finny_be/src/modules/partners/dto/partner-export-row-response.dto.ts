import { EPartnerKind, IPartnerExportRow } from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { CodedRefResponseDto } from '../../../common/swagger/coded-ref-response.dto';

/** QT-36 b: a partner as the MISA template of customers and suppliers takes it. */
export class PartnerExportRowResponseDto implements IPartnerExportRow {
  @ApiProperty({ example: 'NCC0001' })
  code!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ enum: EPartnerKind })
  kind!: EPartnerKind;

  @ApiProperty({
    type: String,
    nullable: true,
    description: "In full; a person's is masked to an administrator (QT-34 b).",
  })
  taxCode!: string | null;

  @ApiProperty({ type: String, nullable: true })
  address!: string | null;

  @ApiProperty({ type: String, nullable: true })
  phone!: string | null;

  @ApiProperty({ type: String, nullable: true })
  email!: string | null;

  @ApiProperty()
  isCustomer!: boolean;

  @ApiProperty()
  isSupplier!: boolean;

  @ApiProperty({ type: [CodedRefResponseDto], description: 'By code' })
  groups!: CodedRefResponseDto[];
}
