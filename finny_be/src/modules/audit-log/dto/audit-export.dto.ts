import { IAuditLogQuery } from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, Max, Min, ValidateNested } from 'class-validator';
import { AuditLogQueryDto } from './audit-log-query.dto';

/** `audit_logs.seq` is a 32-bit integer. */
const SEQ_MAX = 2_147_483_647;

/** `POST /audit-logs/exports`: the filters of the list and the line the dialog counted to. */
export class AuditExportInputDto {
  @ApiProperty({ type: AuditLogQueryDto })
  @ValidateNested()
  @Type(() => AuditLogQueryDto)
  filter!: AuditLogQueryDto;

  @ApiProperty({ description: 'The newest line the confirmation dialog counted' })
  @IsInt()
  @Min(1)
  @Max(SEQ_MAX)
  upToSeq!: number;
}

export type TAuditExportFilter = IAuditLogQuery;
