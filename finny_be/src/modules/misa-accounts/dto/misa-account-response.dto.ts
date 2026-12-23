import { IMisaAccount, IMisaAccountExport, IMisaAccountTarget } from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';

class MisaAccountTargetResponseDto implements IMisaAccountTarget {
  @ApiProperty() id!: string;
  @ApiProperty({ example: '5111' }) code!: string;
  @ApiProperty() name!: string;
}

class MisaAccountEditorResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
}

/** A row of the lookup (Bảng 4.6). */
export class MisaAccountResponseDto implements IMisaAccount {
  @ApiProperty() id!: string;
  @ApiProperty({ example: '5118' }) code!: string;
  @ApiProperty({ example: 'Doanh thu khác' }) name!: string;
  @ApiProperty({ type: MisaAccountTargetResponseDto, nullable: true })
  finnyAccount!: MisaAccountTargetResponseDto | null;

  @ApiProperty({ type: MisaAccountEditorResponseDto, nullable: true })
  editedBy!: MisaAccountEditorResponseDto | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true }) editedAt!: string | null;
  @ApiProperty({ format: 'date-time' }) updatedAt!: string;
}

/** "Xuất ra Excel" (bước 5): the head of the file and its rows. */
export class MisaAccountExportResponseDto implements IMisaAccountExport {
  @ApiProperty() companyName!: string;
  @ApiProperty({ format: 'date-time' }) exportedAt!: string;
  @ApiProperty() exportedBy!: string;
  @ApiProperty({ type: [MisaAccountResponseDto] }) rows!: MisaAccountResponseDto[];
}
