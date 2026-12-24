import { ISampleEntryCashFlowPreviewInput, SAMPLE_ENTRY_MAX_LINES } from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsOptional, IsUUID, ValidateNested } from 'class-validator';

class CashFlowPreviewLineDto {
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  @IsOptional()
  @IsUUID()
  debitAccountId: string | null = null;

  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  @IsOptional()
  @IsUUID()
  creditAccountId: string | null = null;
}

/** The lines of "Thêm nghiệp vụ mẫu" or "Sửa" as they are typed (issue #71). */
export class SampleEntryCashFlowPreviewDto implements ISampleEntryCashFlowPreviewInput {
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  @IsOptional()
  @IsUUID()
  sampleEntryId: string | null = null;

  @ApiProperty({ type: [CashFlowPreviewLineDto] })
  @IsArray()
  @ArrayMaxSize(SAMPLE_ENTRY_MAX_LINES)
  @ValidateNested({ each: true })
  @Type(() => CashFlowPreviewLineDto)
  lines!: CashFlowPreviewLineDto[];
}
