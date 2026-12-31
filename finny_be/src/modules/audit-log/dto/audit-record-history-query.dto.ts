import { EAuditObjectType, IAuditRecordHistoryQuery } from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { RecordHistoryQueryDto } from './record-history-query.dto';

/** As long as the longest key a line is written under (`composeFileLinkKey`). */
const OBJECT_ID_MAX_LENGTH = 200;

/** Query of the history of the record of an audit line (FIN-21 UC-02 step 6). */
export class AuditRecordHistoryQueryDto
  extends RecordHistoryQueryDto
  implements IAuditRecordHistoryQuery
{
  @ApiProperty({ enum: EAuditObjectType, description: 'The kind of record of the line' })
  @IsIn(Object.values(EAuditObjectType))
  objectType!: EAuditObjectType;

  @ApiProperty({ description: 'The record of the line, as the line names it' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(OBJECT_ID_MAX_LENGTH)
  objectId!: string;
}
