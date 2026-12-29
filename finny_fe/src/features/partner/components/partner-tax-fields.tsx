import { EPartnerKind, PARTNER_TAX_CODE_MAX_LENGTH } from '@finny/shared';
import { useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import styles from './partner-form.module.css';
import { PartnerTextField } from './partner-text-field';

import type { IPartnerFieldState } from '../partner-form-errors';
import type { TPartnerFormApi } from '../use-partner-form';

interface IPartnerTaxFieldsProps {
  form: TPartnerFormApi;
  /** Prefix of the ids of the boxes. */
  id: string;
  taxCode: IPartnerFieldState;
  identityNo: IPartnerFieldState;
  /** The words beside the boxes: designs 4.2 and 4.4 each have their own. */
  taxCodeHint?: string;
  identityNoHint?: string;
  identityNoPlaceholder?: string;
}

/**
 * "Mã số thuế" and, for an individual only, "Số giấy tờ" right under it (table 4.2, fields 6 and
 * 16). The tax code is required of an organization in Vietnam only (QT-04).
 */
export const PartnerTaxFields = ({
  form,
  id,
  taxCode,
  identityNo,
  taxCodeHint,
  identityNoHint,
  identityNoPlaceholder,
}: IPartnerTaxFieldsProps) => {
  const { t } = useTranslation('partner');
  const [kind, isForeign] = useWatch({ control: form.control, name: ['kind', 'isForeign'] });

  return (
    <>
      <PartnerTextField
        autoComplete="off"
        hint={taxCodeHint}
        id={`${id}-tax-code`}
        isRequired={kind === EPartnerKind.Organization && !isForeign}
        label={t('field.taxCode')}
        maxLength={PARTNER_TAX_CODE_MAX_LENGTH}
        {...taxCode}
        {...form.register('taxCode')}
      />
      {/* Spaces are left out of the number, so the box takes more than its 20 characters. */}
      {kind === EPartnerKind.Individual ? (
        <PartnerTextField
          autoComplete="off"
          fieldClassName={styles.underTaxCode}
          hint={identityNoHint}
          id={`${id}-identity-no`}
          label={t('field.identityNo')}
          placeholder={identityNoPlaceholder}
          {...identityNo}
          {...form.register('identityNo')}
        />
      ) : null}
    </>
  );
};
