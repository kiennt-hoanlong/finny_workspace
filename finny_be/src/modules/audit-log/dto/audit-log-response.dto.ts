import {
  IAuditLogActorOption,
  IAuditLogCompanyOption,
  IAuditLogFilterOptions,
  IAuditLogRow,
} from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';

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
