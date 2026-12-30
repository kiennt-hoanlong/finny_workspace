import { ApiProperty } from '@nestjs/swagger';
import { ISavedPartnerBankAccountView } from '../partner-bank-account.view';
import { PartnerBankAccountResponseDto } from './partner-bank-account-response.dto';

/** `ISavedPartnerBankAccount` as a class, so Swagger can describe it. */
export class SavedPartnerBankAccountResponseDto
  extends PartnerBankAccountResponseDto
  implements ISavedPartnerBankAccountView
{
  @ApiProperty({
    description:
      'An entry in the books names the partner, or one merged into it. The CEOs are then told at ' +
      'once of an account added and of another default one (QT-27.3 a).',
  })
  hasPostedEntry!: boolean;
}
