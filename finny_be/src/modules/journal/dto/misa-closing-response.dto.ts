import { IMisaClosingResult, IMisaOpenEntry } from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { MisaEntryStandingResponseDto } from './misa-version-response.dto';

export class MisaOpenEntryResponseDto implements IMisaOpenEntry {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ description: 'Of the entry in the MISA version' })
  version!: number;

  @ApiProperty({ description: 'How often the original changed since it was posted' })
  originalChanges!: number;

  @ApiProperty({ example: 'BT-2027-00001' })
  entryNumber!: string;

  @ApiProperty({ type: String, format: 'date' })
  postingDate!: string;

  @ApiProperty()
  description!: string;

  @ApiProperty({ description: 'In dong' })
  totalAmount!: number;

  @ApiProperty({ type: MisaEntryStandingResponseDto })
  standing!: MisaEntryStandingResponseDto;
}

export class MisaClosingResultResponseDto implements IMisaClosingResult {
  @ApiProperty({ format: 'uuid' })
  periodId!: string;

  @ApiProperty()
  closedCount!: number;

  @ApiProperty()
  leftOpenCount!: number;
}
