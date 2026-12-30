import { IRemovePartnerOldCodeInput, PARTNER_CODE_MAX_LENGTH } from '@finny/shared';
import { CodeField } from './partner-fields';

export class RemovePartnerOldCodeDto implements IRemovePartnerOldCodeInput {
  @CodeField(PARTNER_CODE_MAX_LENGTH, 'DT00131')
  code!: string;
}
