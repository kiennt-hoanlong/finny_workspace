import {
  IUpdatePartnerInput,
  PARTNER_EDITABLE_STATUSES,
  TPartnerEditableStatus,
} from '@finny/shared';
import { ApiPropertyOptional, OmitType, PartialType } from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import { OptionalNotNull } from '../../../common/decorators/optional-not-null.decorator';
import { CreatePartnerDto } from './create-partner.dto';

/**
 * Every field may be left out, and keeps its value then. `null` still meets the validators
 * (`skipNullProperties: false`), so it clears only the fields that have a "none".
 * The code is not here: it changes only through an approved code change. Nor is
 * `notDuplicateOfIds`: an edit is scanned for duplicates once it is saved (QT-23 b).
 */
export class UpdatePartnerDto
  extends PartialType(
    OmitType(CreatePartnerDto, ['code', 'notDuplicateOfIds', 'source'] as const),
    {
      skipNullProperties: false,
    },
  )
  implements IUpdatePartnerInput
{
  @ApiPropertyOptional({
    enum: PARTNER_EDITABLE_STATUSES,
    description: '`MERGED` is reached only through a merge.',
  })
  @OptionalNotNull()
  @IsIn(PARTNER_EDITABLE_STATUSES)
  status?: TPartnerEditableStatus;
}
