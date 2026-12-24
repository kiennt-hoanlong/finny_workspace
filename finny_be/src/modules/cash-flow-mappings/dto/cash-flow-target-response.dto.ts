import { ECashFlowClassification, ICashFlowTarget } from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { CodedRefResponseDto } from '../../../common/swagger/coded-ref-response.dto';

export class CashFlowTargetResponseDto implements ICashFlowTarget {
  @ApiProperty({ enum: ECashFlowClassification }) classification!: ECashFlowClassification;
  @ApiProperty({ type: CodedRefResponseDto, nullable: true })
  indicator!: CodedRefResponseDto | null;
}
