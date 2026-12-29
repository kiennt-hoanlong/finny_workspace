import {
  EMisaEntryAction,
  EMisaEntryLabel,
  EMisaEntryState,
  IMisaEntryDetail,
  IMisaEntryHistoryLine,
  IMisaEntryStanding,
  IMisaEntryTaken,
} from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { UserRefResponseDto } from '../../partners/dto/user-ref-response.dto';
import {
  JournalEntryDetailResponseDto,
  JournalEntryResponseDto,
} from './journal-entry-response.dto';

export class MisaEntryStandingResponseDto implements IMisaEntryStanding {
  @ApiProperty({ enum: Object.values(EMisaEntryState) })
  state!: EMisaEntryState;

  @ApiProperty({ enum: Object.values(EMisaEntryLabel), isArray: true })
  labels!: EMisaEntryLabel[];
}

export class MisaEntryDetailResponseDto implements IMisaEntryDetail {
  @ApiProperty({ description: 'Of the entry in the MISA version' })
  version!: number;

  @ApiProperty({ description: 'How often the original changed since it was posted' })
  originalChanges!: number;

  @ApiProperty({ type: JournalEntryDetailResponseDto, description: 'As the MISA version has it' })
  entry!: JournalEntryDetailResponseDto;

  @ApiProperty({ type: MisaEntryStandingResponseDto })
  standing!: MisaEntryStandingResponseDto;

  @ApiProperty({
    type: JournalEntryResponseDto,
    nullable: true,
    description: 'The original, once it changed after the entry was edited here',
  })
  original!: JournalEntryResponseDto | null;

  @ApiProperty({ enum: Object.values(EMisaEntryAction), isArray: true })
  allowedActions!: EMisaEntryAction[];
}

export class MisaEntryTakenResponseDto implements IMisaEntryTaken {
  @ApiProperty({
    type: MisaEntryDetailResponseDto,
    nullable: true,
    description: '`null` when the entry left the MISA version with its cancelled original',
  })
  detail!: MisaEntryDetailResponseDto | null;
}

export class MisaEntryHistoryLineResponseDto implements IMisaEntryHistoryLine {
  @ApiProperty()
  id!: string;

  @ApiProperty({ enum: Object.values(EMisaEntryAction) })
  action!: EMisaEntryAction;

  @ApiProperty({ type: UserRefResponseDto, nullable: true })
  actor!: UserRefResponseDto | null;

  @ApiProperty({ format: 'date-time' })
  at!: string;
}
