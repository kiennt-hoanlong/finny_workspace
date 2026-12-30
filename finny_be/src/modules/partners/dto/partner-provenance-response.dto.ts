import { IPartnerImportOrigin, IPartnerOldCode, IPartnerProvenance } from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { CodedRefResponseDto } from '../../../common/swagger/coded-ref-response.dto';

export class PartnerImportOriginResponseDto implements IPartnerImportOrigin {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({
    example: 'DanhBaDoiTac-MISA.xlsx',
    description: 'The file, or the outside system of a sync run',
  })
  name!: string;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;
}

export class PartnerOldCodeResponseDto implements IPartnerOldCode {
  @ApiProperty({
    example: 'DT00131',
    description:
      'With neither link below, the code of an Excel row: the only kind ' +
      '`POST /partners/:id/old-codes/remove` takes off',
  })
  code!: string;

  @ApiProperty({
    type: String,
    nullable: true,
    format: 'uuid',
    description: 'The approved request that replaced the code',
  })
  codeChangeId!: string | null;

  @ApiProperty({
    type: CodedRefResponseDto,
    nullable: true,
    description: 'The partner merged into this one, which keeps the code',
  })
  mergedPartner!: CodedRefResponseDto | null;
}

/** "Nguồn tạo" and "Mã cũ" of a partner (UC 4.3 step 1). */
export class PartnerProvenanceResponseDto implements IPartnerProvenance {
  @ApiProperty({
    type: PartnerImportOriginResponseDto,
    nullable: true,
    description: 'Null unless an import added the partner',
  })
  importedFrom!: PartnerImportOriginResponseDto | null;

  @ApiProperty({ type: [PartnerOldCodeResponseDto] })
  oldCodes!: PartnerOldCodeResponseDto[];
}
