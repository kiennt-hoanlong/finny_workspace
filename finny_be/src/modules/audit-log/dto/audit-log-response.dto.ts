import {
  EAuditRecordAccess,
  EAuditSource,
  IAuditLogActorOption,
  IAuditLogCompanyOption,
  IAuditLogDetail,
  IAuditLogFilterOptions,
  IAuditLogRow,
  IAuditValueRow,
  TAuditValue,
} from '@finny/shared';
import { ApiProperty, ApiPropertyOptions } from '@nestjs/swagger';

export class AuditLogRowResponseDto implements IAuditLogRow {
  @ApiProperty({ description: 'The number of the line' })
  seq!: number;

  @ApiProperty({ format: 'date-time' })
  occurredAt!: string;

  @ApiProperty({ type: String, nullable: true })
  companyId!: string | null;

  @ApiProperty({ type: String, nullable: true, description: 'Empty for shared data' })
  companyName!: string | null;

  @ApiProperty({ type: String, nullable: true })
  actorId!: string | null;

  @ApiProperty({ type: String, nullable: true, description: 'Empty when the system acted' })
  actorName!: string | null;

  @ApiProperty()
  action!: string;

  @ApiProperty({ type: String, nullable: true })
  module!: string | null;

  @ApiProperty()
  objectType!: string;

  @ApiProperty({ type: String, nullable: true })
  objectId!: string | null;

  @ApiProperty({ type: String, nullable: true, description: 'The code and the name of the record' })
  objectLabel!: string | null;
}

class AuditLogCompanyOptionResponseDto implements IAuditLogCompanyOption {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;
}

class AuditLogActorOptionResponseDto implements IAuditLogActorOption {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  isLocked!: boolean;
}

export class AuditLogFilterOptionsResponseDto implements IAuditLogFilterOptions {
  @ApiProperty({ type: [AuditLogCompanyOptionResponseDto] })
  companies!: AuditLogCompanyOptionResponseDto[];

  @ApiProperty({ type: [AuditLogActorOptionResponseDto] })
  actors!: AuditLogActorOptionResponseDto[];

  @ApiProperty({ type: [String] })
  objectTypes!: string[];
}

const VALUE: ApiPropertyOptions = {
  oneOf: [{ type: 'string' }, { type: 'number' }, { type: 'boolean' }],
  nullable: true,
  description: 'A personal number shows its last four characters only',
};

class AuditValueRowResponseDto implements IAuditValueRow {
  @ApiProperty({ description: 'The technical name of the field' })
  key!: string;

  @ApiProperty(VALUE)
  before!: TAuditValue;

  @ApiProperty(VALUE)
  after!: TAuditValue;

  @ApiProperty()
  isChanged!: boolean;
}

export class AuditLogDetailResponseDto extends AuditLogRowResponseDto implements IAuditLogDetail {
  @ApiProperty({ type: [String] })
  relatedCompanyNames!: string[];

  @ApiProperty({ type: String, nullable: true })
  ip!: string | null;

  @ApiProperty({ type: String, nullable: true })
  userAgent!: string | null;

  @ApiProperty({ type: String, nullable: true })
  traceId!: string | null;

  @ApiProperty({ enum: EAuditSource })
  source!: EAuditSource;

  @ApiProperty({
    type: [AuditValueRowResponseDto],
    nullable: true,
    description: 'Empty for a line without values, and when `areValuesHidden`',
  })
  values!: AuditValueRowResponseDto[] | null;

  @ApiProperty()
  areValuesHidden!: boolean;

  @ApiProperty({ enum: EAuditRecordAccess })
  recordAccess!: EAuditRecordAccess;
}
