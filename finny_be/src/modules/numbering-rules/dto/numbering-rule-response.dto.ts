import {
  ENumberingChoiceStatus,
  ENumberResetCycle,
  INumberingRow,
  INumberingRuleView,
  INumberingScreen,
} from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';

export class NumberingRuleViewResponseDto implements INumberingRuleView {
  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description: '`null`: a suggestion',
  })
  id!: string | null;

  @ApiProperty({ description: 'Empty when the rule has none' })
  prefix!: string;

  @ApiProperty({ example: '{PREFIX}-{YYYY}-{SEQ}' })
  pattern!: string;

  @ApiProperty()
  seqLength!: number;

  @ApiProperty({ enum: ENumberResetCycle })
  resetCycle!: ENumberResetCycle;

  @ApiProperty()
  startNumber!: number;

  @ApiProperty({ type: String, format: 'date', nullable: true })
  effectiveFrom!: string | null;

  @ApiProperty({ type: String, format: 'date', nullable: true })
  effectiveTo!: string | null;

  @ApiProperty({ enum: ENumberingChoiceStatus })
  choiceStatus!: ENumberingChoiceStatus;

  @ApiProperty({ description: 'It gave a number (QT-73 a)' })
  isLocked!: boolean;

  @ApiProperty({ example: 'PC-2027-00001' })
  sampleNumber!: string;
}

class NumberingVoucherTypeResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  code!: string;

  @ApiProperty()
  name!: string;
}

export class NumberingRowResponseDto implements INumberingRow {
  @ApiProperty({
    type: NumberingVoucherTypeResponseDto,
    nullable: true,
    description: '`null`: the journal entry numbers',
  })
  voucherType!: NumberingVoucherTypeResponseDto | null;

  @ApiProperty({ type: NumberingRuleViewResponseDto, isArray: true })
  rules!: NumberingRuleViewResponseDto[];

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'PC-2027-00128',
    description: 'The last number of the current cycle of the rule in force; `null`: none yet',
  })
  lastIssuedNumber!: string | null;

  @ApiProperty({ type: Number, nullable: true, example: 128 })
  lastIssued!: number | null;
}

export class NumberingScreenResponseDto implements INumberingScreen {
  @ApiProperty({ type: NumberingRowResponseDto, isArray: true })
  rows!: NumberingRowResponseDto[];

  @ApiProperty({ description: '1a: the types on a suggestion not locked yet' })
  suggestedTypeCount!: number;
}
