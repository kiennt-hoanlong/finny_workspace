import {
  EReportLineMethod,
  EReportSign,
  EReportTemplate,
  EReportTerm,
  IReportLineAccountInput,
  IUpdateReportLineAccountInput,
} from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsOptional, IsUUID } from 'class-validator';
import { IsInstant } from '../../../common/decorators/is-instant.decorator';

export class ReportLineQueryDto {
  @ApiProperty({ enum: EReportTemplate })
  @IsIn(Object.values(EReportTemplate))
  template!: EReportTemplate;
}

/** "Thêm dòng" (Bảng 4.5). A field left out or `null` is answered with 5c. */
export class ReportLineAccountInputDto implements IReportLineAccountInput {
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  @IsOptional()
  @IsUUID()
  accountId: string | null = null;

  @ApiProperty({ enum: EReportLineMethod, nullable: true })
  @IsOptional()
  @IsIn(Object.values(EReportLineMethod))
  method: EReportLineMethod | null = null;

  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  @IsOptional()
  @IsUUID()
  contraAccountId: string | null = null;

  @ApiProperty({ enum: EReportSign, nullable: true })
  @IsOptional()
  @IsIn(Object.values(EReportSign))
  sign: EReportSign | null = null;

  @ApiProperty({ enum: EReportTerm, nullable: true })
  @IsOptional()
  @IsIn(Object.values(EReportTerm))
  term: EReportTerm | null = null;
}

export class UpdateReportLineAccountInputDto
  extends ReportLineAccountInputDto
  implements IUpdateReportLineAccountInput
{
  @ApiProperty({ format: 'date-time', description: '`updatedAt` of the row as it was read' })
  @IsInstant()
  expectedUpdatedAt!: string;
}

export class RemoveReportLineAccountQueryDto {
  @ApiProperty({ format: 'date-time', description: '`updatedAt` of the row as it was read' })
  @IsInstant()
  expectedUpdatedAt!: string;
}
