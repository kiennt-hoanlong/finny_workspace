import { EAuditObjectType, IAuditRecordHistory, IPaginationMeta } from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { RecordHistoryEntryResponseDto } from './record-history-entry-response.dto';

class AuditRecordHistoryMetaResponseDto implements IPaginationMeta {
  @ApiProperty()
  page!: number;

  @ApiProperty()
  limit!: number;

  @ApiProperty({ description: 'The number of milestones' })
  total!: number;

  @ApiProperty()
  totalPages!: number;
}

export class AuditRecordHistoryResponseDto implements IAuditRecordHistory {
  @ApiProperty({ enum: EAuditObjectType, description: 'The record the history is of' })
  objectType!: EAuditObjectType;

  @ApiProperty()
  objectId!: string;

  @ApiProperty({ type: String, nullable: true, description: 'The name of the record' })
  objectLabel!: string | null;

  @ApiProperty({ description: 'The record was deleted: its history opens from the log only' })
  isDeleted!: boolean;

  @ApiProperty({ type: [RecordHistoryEntryResponseDto] })
  items!: RecordHistoryEntryResponseDto[];

  @ApiProperty({ type: AuditRecordHistoryMetaResponseDto })
  meta!: AuditRecordHistoryMetaResponseDto;
}
