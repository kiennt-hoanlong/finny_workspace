import {
  CASH_FLOW_CHOSEN_CLASSIFICATIONS,
  CASH_FLOW_REASON_MAX_LENGTH,
  IBulkAssignCashFlowInput,
  ICashFlowIndicatorChoice,
  ICashFlowLineRef,
  ICashFlowSplitPartInput,
  ISplitCashFlowLineInput,
  IUpdateCashFlowLineInput,
  JOURNAL_AMOUNT_MAX,
  TCashFlowChosenClassification,
} from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsUUID,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { NullableIdField, ServiceCheckedNullableTextField } from '../../../common/dto/form-fields';

/** How many parts a split may give: far more than a payment is ever cut into. */
const CASH_FLOW_PARTS_MAX = 50;
/** How many lines one bulk assignment takes: the rows ticked, over a few pages at most. */
const CASH_FLOW_BULK_ITEMS_MAX = 500;

/** An indicator, or "Không tính" (QT-79). Which goes with which is checked by the service. */
class CashFlowIndicatorChoiceDto implements ICashFlowIndicatorChoice {
  @ApiProperty({ enum: CASH_FLOW_CHOSEN_CLASSIFICATIONS })
  @IsIn(CASH_FLOW_CHOSEN_CLASSIFICATIONS)
  classification!: TCashFlowChosenClassification;

  @NullableIdField('A detail line of B03: set exactly when CLASSIFIED')
  indicatorId!: string | null;
}

/** Route 6.2. */
export class UpdateCashFlowLineDto
  extends CashFlowIndicatorChoiceDto
  implements IUpdateCashFlowLineInput
{
  @ApiProperty({ type: Number, minimum: 0 })
  @IsInt()
  @Min(0)
  version!: number;

  @ServiceCheckedNullableTextField(CASH_FLOW_REASON_MAX_LENGTH)
  reason!: string | null;
}

/** A cash line as it was read. */
export class CashFlowLineRefDto implements ICashFlowLineRef {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  id!: string;

  @ApiProperty({ type: Number, minimum: 0 })
  @IsInt()
  @Min(0)
  version!: number;
}

export class CashFlowSplitPartDto
  extends CashFlowIndicatorChoiceDto
  implements ICashFlowSplitPartInput
{
  @ApiProperty({ type: Number, minimum: 1, maximum: JOURNAL_AMOUNT_MAX, description: 'In dong' })
  @IsInt()
  @Min(1)
  @Max(JOURNAL_AMOUNT_MAX)
  amount!: number;
}

/** Route 6.3. */
export class SplitCashFlowLineDto implements ISplitCashFlowLineInput {
  @ApiProperty({ type: [CashFlowLineRefDto], description: 'Every part the group has, as read' })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(CASH_FLOW_PARTS_MAX)
  @ValidateNested({ each: true })
  @Type(() => CashFlowLineRefDto)
  current!: CashFlowLineRefDto[];

  @ApiProperty({ type: [CashFlowSplitPartDto], description: 'One part undoes the split (6b A13)' })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(CASH_FLOW_PARTS_MAX)
  @ValidateNested({ each: true })
  @Type(() => CashFlowSplitPartDto)
  parts!: CashFlowSplitPartDto[];

  @ServiceCheckedNullableTextField(CASH_FLOW_REASON_MAX_LENGTH)
  reason!: string | null;
}

/** Route 6.4 (chốt 6b A10). */
export class BulkAssignCashFlowDto
  extends CashFlowIndicatorChoiceDto
  implements IBulkAssignCashFlowInput
{
  @ApiProperty({ type: [CashFlowLineRefDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(CASH_FLOW_BULK_ITEMS_MAX)
  @ValidateNested({ each: true })
  @Type(() => CashFlowLineRefDto)
  items!: CashFlowLineRefDto[];

  @ServiceCheckedNullableTextField(CASH_FLOW_REASON_MAX_LENGTH)
  reason!: string | null;
}
