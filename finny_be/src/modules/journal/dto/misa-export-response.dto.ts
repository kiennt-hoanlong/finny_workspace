import {
  EMisaExportBlockerCode,
  EMisaExportNoticeCode,
  IMisaExport,
  IMisaExportBlocker,
  IMisaExportCheck,
  IMisaExportNotice,
  IMisaNewPartners,
} from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { UserRefResponseDto } from '../../partners/dto/user-ref-response.dto';

/** The DTOs below only document the routes of the exports for Swagger. */

export class MisaNewPartnersResponseDto implements IMisaNewPartners {
  @ApiProperty({ description: 'An entry of the period names a partner added since it began' })
  hasNewPartners!: boolean;
}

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

  @ApiProperty({ description: 'Lines of those entries, not rows of the file' })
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

  @ApiProperty({
    description: 'Lines of those entries. The oldest exports hold the number of rows of their file',
  })
  lineCount!: number;

  @ApiProperty({ description: 'Entries to type into MISA by hand, in the exports that had any' })
  manualEntryCount!: number;

  @ApiProperty({ example: 'MDR-01-2027-20270205-1005.xlsx' })
  fileName!: string;

  @ApiProperty({ type: UserRefResponseDto })
  exportedBy!: UserRefResponseDto;

  @ApiProperty({ format: 'date-time' })
  exportedAt!: string;
}
