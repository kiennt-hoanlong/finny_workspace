import { PARTNER_CODE_MAX_LENGTH } from '@finny/shared';
import { CodeField } from './partner-fields';

/** Query of `GET /partners/code-check`. */
export class PartnerCodeCheckQueryDto {
  @CodeField(PARTNER_CODE_MAX_LENGTH, 'DT00125')
  code!: string;
}
