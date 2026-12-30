import { IUpdatePartnerBankAccountInput } from '@finny/shared';
import { ApiPropertyOptional, PartialType, PickType } from '@nestjs/swagger';
import { IsBoolean, IsISO8601 } from 'class-validator';
import { OptionalNotNull } from '../../../common/decorators/optional-not-null.decorator';
import { CreatePartnerBankAccountDto } from './create-partner-bank-account.dto';

/**
 * Every field may be left out, and keeps its value then. The bank and the number do not change:
 * another account is a new one. `null` still meets the validators (`skipNullProperties: false`),
 * so it clears only the branch. Making an inactive account the default is refused with
 * `PARTNER_BANK_ACCOUNT_INACTIVE`, unless `isActive` makes it active again.
 */
export class UpdatePartnerBankAccountDto
  extends PartialType(
    PickType(CreatePartnerBankAccountDto, ['accountHolder', 'branch', 'isDefault'] as const),
    { skipNullProperties: false },
  )
  implements IUpdatePartnerBankAccountInput
{
  @ApiPropertyOptional({
    description:
      'An account made inactive stops being the default. One made active again becomes it on a ' +
      'partner without a default.',
  })
  @OptionalNotNull()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({
    format: 'date-time',
    description:
      'The updatedAt the page read. Someone else saved the account since: 409 RECORD_CHANGED; ' +
      'the caller did: 409 RECORD_CHANGED_BY_YOU, but their own save sent again is answered as ' +
      'saved. A flag alone, moved already by someone else: 409 DONE_BY_SOMEONE_ELSE. Left out: ' +
      'no check.',
  })
  @OptionalNotNull()
  @IsISO8601({ strict: true })
  expectedUpdatedAt?: string;
}
