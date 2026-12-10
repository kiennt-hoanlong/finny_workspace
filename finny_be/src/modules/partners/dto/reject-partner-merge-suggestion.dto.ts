import {
  IRejectPartnerMergeSuggestionInput,
  PARTNER_MERGE_REJECT_REASON_MAX_LENGTH,
} from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { trimText } from '../../../common/dto/transforms';

export class RejectPartnerMergeSuggestionDto implements IRejectPartnerMergeSuggestionInput {
  @ApiProperty({
    maxLength: PARTNER_MERGE_REJECT_REASON_MAX_LENGTH,
    example: 'Hai công ty khác nhau, chỉ trùng tên thương mại',
    description: 'Required: the pair is then remembered, and the scan does not suggest it again.',
  })
  @Transform(trimText)
  @IsString()
  @MinLength(1)
  @MaxLength(PARTNER_MERGE_REJECT_REASON_MAX_LENGTH)
  reason!: string;
}
