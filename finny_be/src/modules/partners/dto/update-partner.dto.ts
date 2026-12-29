import {
  IUpdatePartnerInput,
  PARTNER_EDITABLE_STATUSES,
  TPartnerEditableStatus,
} from '@finny/shared';
import { ApiPropertyOptional, OmitType, PartialType } from '@nestjs/swagger';
import { IsIn, IsISO8601 } from 'class-validator';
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

  @ApiPropertyOptional({
    format: 'date-time',
    description:
      'The updatedAt the page read. Someone else saved the partner since: 409 RECORD_CHANGED; ' +
      'the caller did: 409 RECORD_CHANGED_BY_YOU, but their own save sent again is answered as ' +
      'saved. A status alone, moved already by someone else: 409 DONE_BY_SOMEONE_ELSE. Left ' +
      'out: no check.',
  })
  @OptionalNotNull()
  @IsISO8601({ strict: true })
  expectedUpdatedAt?: string;
}
