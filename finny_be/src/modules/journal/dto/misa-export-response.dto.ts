import {
  EMisaExportBlockerCode,
  EMisaExportNoticeCode,
  IMisaExport,
  IMisaExportBlocker,
  IMisaExportCheck,
  IMisaExportNotice,
} from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { UserRefResponseDto } from '../../partners/dto/user-ref-response.dto';

/** The DTOs below only document routes 4.9 to 4.11 for Swagger. */

export class MisaExportBlockerDto implements IMisaExportBlocker {
  @ApiProperty({ enum: Object.values(EMisaExportBlockerCode) })
  code!: EMisaExportBlockerCode;

  @ApiProperty({ type: String, nullable: true, example: '3386' })
  accountCode!: string | null;

  @ApiProperty({
    type: String,
    format: 'date',
    nullable: true,
    description: 'With `ACCOUNT_RULE_MISSING`: the first posting date without a rule',
  })
  postingDate!: string | null;
}

export class MisaExportNoticeDto implements IMisaExportNotice {
  @ApiProperty({ enum: Object.values(EMisaExportNoticeCode) })
  code!: EMisaExportNoticeCode;
}

export class MisaExportCheckResponseDto implements IMisaExportCheck {
  @ApiProperty()
  entryCount!: number;

  @ApiProperty({ description: 'Rows of the first sheet' })
  lineCount!: number;

  @ApiProperty({ type: [MisaExportBlockerDto] })
  blockers!: MisaExportBlockerDto[];

  @ApiProperty({ type: [MisaExportNoticeDto] })
  notices!: MisaExportNoticeDto[];
}

export class MisaExportResponseDto implements IMisaExport {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 3 })
  exportNo!: number;

  @ApiProperty({ format: 'uuid' })
  periodId!: string;

  @ApiProperty()
  onlyNew!: boolean;

  @ApiProperty()
  entryCount!: number;

  @ApiProperty({ description: 'Rows of the first sheet' })
  lineCount!: number;

  @ApiProperty({ description: 'Entries to type into MISA by hand, in the exports that had any' })
  manualEntryCount!: number;

  @ApiProperty({ example: 'HL-so-nhat-ky-chung-01-2027-20270128-153000.xlsx' })
  fileName!: string;

  @ApiProperty({ type: UserRefResponseDto })
  exportedBy!: UserRefResponseDto;

  @ApiProperty({ format: 'date-time' })
  exportedAt!: string;
}
