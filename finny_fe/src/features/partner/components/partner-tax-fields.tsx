import {
  EPartnerKind,
  PARTNER_IDENTITY_NO_MAX_LENGTH,
  PARTNER_TAX_CODE_MAX_LENGTH,
} from '@finny/shared';
import { useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import styles from './partner-form.module.css';
import { PartnerNumberField } from './partner-number-field';

import type { IPartnerFieldState } from '../partner-form-errors';
import type { TPartnerFormApi } from '../use-partner-form';
import type { IPartnerNumberReveal } from '../use-partner-number-reveal';

interface IPartnerTaxFieldsProps {
  form: TPartnerFormApi;
  /** Prefix of the ids of the boxes. */
  id: string;
  taxCode: IPartnerFieldState;
  identityNo: IPartnerFieldState;
  /** "Hiện" of the saved partner the form was filled from. */
  reveal?: IPartnerNumberReveal;
  /** An edit of a partner without a tax code asks for none (QT-04 a). */
  mayLackTaxCode?: boolean;
  /** The words beside the boxes: designs 4.2 and 4.4 each have their own. */
  taxCodeHint?: string;
  identityNoHint?: string;
  identityNoPlaceholder?: string;
}

/**
 * "Mã số thuế" and, for an individual only, "Số giấy tờ" right under it (table 4.2, fields 6 and
 * 16). The tax code is required of an organization in Vietnam only (QT-04), which the words beside
 * the box say too.
 */
export const PartnerTaxFields = ({
  form,
  id,
  taxCode,
  identityNo,
  reveal,
  mayLackTaxCode = false,
  taxCodeHint,
  identityNoHint,
  identityNoPlaceholder,
}: IPartnerTaxFieldsProps) => {
  const { t } = useTranslation('partner');
  const [kind, isForeign] = useWatch({ control: form.control, name: ['kind', 'isForeign'] });

  return (
    <>
      <PartnerNumberField
        autoComplete="off"
        form={form}
        hint={mayLackTaxCode ? undefined : taxCodeHint}
        id={`${id}-tax-code`}
        isRequired={kind === EPartnerKind.Organization && !isForeign && !mayLackTaxCode}
        label={t('field.taxCode')}
        maxLength={PARTNER_TAX_CODE_MAX_LENGTH}
        name="taxCode"
        reveal={reveal}
        {...taxCode}
      />
      {kind === EPartnerKind.Individual ? (
        <PartnerNumberField
          autoComplete="off"
          fieldClassName={styles.underTaxCode}
          form={form}
          hint={identityNoHint}
          id={`${id}-identity-no`}
          label={t('field.identityNo')}
          maxLength={PARTNER_IDENTITY_NO_MAX_LENGTH}
          name="identityNo"
          placeholder={identityNoPlaceholder}
          reveal={reveal}
          {...identityNo}
        />
      ) : null}
    </>
  );
};
