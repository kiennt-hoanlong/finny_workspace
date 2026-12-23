import {
  EReportLineMethod,
  EReportSign,
  EReportTemplate,
  EReportTerm,
  IReportLine,
  IReportLineAccount,
} from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { CodedRefResponseDto } from '../../../common/swagger/coded-ref-response.dto';

export class ReportLineResponseDto implements IReportLine {
  @ApiProperty() id!: string;
  @ApiProperty({ enum: EReportTemplate }) template!: EReportTemplate;
  @ApiProperty() code!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ nullable: true, type: String }) parentId!: string | null;
  @ApiProperty() isTotal!: boolean;
  @ApiProperty({ nullable: true, type: String }) formula!: string | null;
  @ApiProperty() isNegative!: boolean;
  @ApiProperty() accountCount!: number;
  @ApiProperty() isAssignable!: boolean;
}

export class ReportLineAccountResponseDto implements IReportLineAccount {
  @ApiProperty() id!: string;
  @ApiProperty({ type: CodedRefResponseDto, nullable: true })
  account!: CodedRefResponseDto | null;

  @ApiProperty({ enum: EReportLineMethod }) method!: EReportLineMethod;
  @ApiProperty({ type: CodedRefResponseDto, nullable: true })
  contraAccount!: CodedRefResponseDto | null;

  @ApiProperty({ enum: EReportSign }) sign!: EReportSign;
  @ApiProperty({ enum: EReportTerm }) term!: EReportTerm;
  @ApiProperty() isSeeded!: boolean;
  @ApiProperty({ format: 'date-time' }) updatedAt!: string;
}
