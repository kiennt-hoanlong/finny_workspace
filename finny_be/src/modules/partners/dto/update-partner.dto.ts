import {
  IUpdatePartnerInput,
  PARTNER_EDITABLE_STATUSES,
  PARTNER_UPDATE_REASON_MAX_LENGTH,
  TPartnerEditableStatus,
} from '@finny/shared';
import { ApiPropertyOptional, OmitType, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsISO8601, IsOptional, IsString } from 'class-validator';
import { OptionalNotNull } from '../../../common/decorators/optional-not-null.decorator';
import { trimText } from '../../../common/dto/transforms';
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

  // Only the service knows whether it is needed: it words a missing or too long one at the field.
  @ApiPropertyOptional({
    maxLength: PARTNER_UPDATE_REASON_MAX_LENGTH,
    example: 'Sửa mã số thuế nhập sai',
    description:
      'QT-26 a, b: required to change the name, the kind, isForeign or the tax code of a partner ' +
      'that an entry in the books names (GET /partners/:id/usage), except to add a tax code still ' +
      'missing. Logged with the change; the name it had is kept as an alias. Missing or too long: ' +
      '400 FIELDS_REJECTED.',
  })
  @Transform(trimText)
  @IsOptional()
  @IsString()
  reason?: string;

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
