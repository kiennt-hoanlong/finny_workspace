import { EAuditExportStatus, IAuditExport, IAuditExportCount } from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';

export class AuditExportCountResponseDto implements IAuditExportCount {
  @ApiProperty({ example: 8 })
  count!: number;

  @ApiProperty({ type: Number, nullable: true, example: 10245 })
  upToSeq!: number | null;
}

export class AuditExportResponseDto implements IAuditExport {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: EAuditExportStatus })
  status!: EAuditExportStatus;

  @ApiProperty({ type: Number, nullable: true, example: 8 })
  rowCount!: number | null;
}
