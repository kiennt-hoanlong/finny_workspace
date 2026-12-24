import {
  ECashFlowDirection,
  ICashFlowLookup,
  ICashFlowMapping,
  ICashFlowMappingChoices,
} from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { CodedRefResponseDto } from '../../../common/swagger/coded-ref-response.dto';
import { CashFlowTargetResponseDto } from './cash-flow-target-response.dto';

export class CashFlowMappingResponseDto implements ICashFlowMapping {
  @ApiProperty() id!: string;
  @ApiProperty({ enum: ECashFlowDirection }) direction!: ECashFlowDirection;
  @ApiProperty({ type: CodedRefResponseDto }) contraAccount!: CodedRefResponseDto;
  @ApiProperty({ type: CodedRefResponseDto, nullable: true })
  sampleEntry!: CodedRefResponseDto | null;

  @ApiProperty({ type: CodedRefResponseDto, nullable: true })
  indicator!: CodedRefResponseDto | null;

  @ApiProperty() isSeeded!: boolean;
  @ApiProperty({ nullable: true, type: String }) updatedByName!: string | null;
  @ApiProperty({ format: 'date-time' }) updatedAt!: string;
}

export class CashFlowMappingChoicesResponseDto implements ICashFlowMappingChoices {
  @ApiProperty({ type: [CodedRefResponseDto] }) indicators!: CodedRefResponseDto[];
  @ApiProperty({ type: [CodedRefResponseDto] }) sampleEntries!: CodedRefResponseDto[];
}

export class CashFlowLookupResponseDto
  extends CashFlowTargetResponseDto
  implements ICashFlowLookup
{
  @ApiProperty({ type: CashFlowMappingResponseDto, nullable: true })
  mapping!: CashFlowMappingResponseDto | null;
}
