import { ICloseMisaPeriodInput, IMisaClosingEntry, MISA_CLOSING_ENTRIES_MAX } from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsBoolean, IsUUID, ValidateNested } from 'class-validator';
import { MisaEntryReadDto } from './misa-version.dto';

export class MisaOpenEntriesQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  periodId!: string;
}

export class MisaClosingEntryDto extends MisaEntryReadDto implements IMisaClosingEntry {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  id!: string;

  @ApiProperty({ description: '"Để lại": the entry stays open' })
  @IsBoolean()
  isLeftOpen!: boolean;
}

export class CloseMisaPeriodDto implements ICloseMisaPeriodInput {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  periodId!: string;

  @ApiProperty({ type: [MisaClosingEntryDto], maxItems: MISA_CLOSING_ENTRIES_MAX })
  @IsArray()
  @ArrayMaxSize(MISA_CLOSING_ENTRIES_MAX)
  @ValidateNested({ each: true })
  @Type(() => MisaClosingEntryDto)
  entries!: MisaClosingEntryDto[];
}
