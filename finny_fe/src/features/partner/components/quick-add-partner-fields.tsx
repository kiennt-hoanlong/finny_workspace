import { useId } from 'react';

import { PARTNER_CODE_MAX_LENGTH, PARTNER_NAME_MAX_LENGTH } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { usePartnerFieldState } from '../use-partner-field-state';
import { PartnerCheckField } from './partner-check-field';
import { PartnerCodeField } from './partner-code-field';
import { PartnerKindChoice } from './partner-kind-choice';
import { PartnerRoleFields } from './partner-role-fields';
import { PartnerTaxFields } from './partner-tax-fields';
import { PartnerTextField } from './partner-text-field';

import type { TPartnerFormApi } from '../use-partner-form';

interface IQuickAddPartnerFieldsProps {
  form: TPartnerFormApi;
}

/**
 * The boxes of design 4.4, in one column: what a voucher needs of a new partner (UC 4.4 bước 2).
 * The other boxes of design 4.2 stay empty, for the page of the partner to fill in later.
 */
export const QuickAddPartnerFields = ({ form }: IQuickAddPartnerFieldsProps) => {
  const { t } = useTranslation('partner');
  const id = useId();
  const getFieldState = usePartnerFieldState(form);

  return (
    <>
      <PartnerCodeField
        form={form}
        hasHint={false}
        id={`${id}-code`}
        {...getFieldState('code', PARTNER_CODE_MAX_LENGTH)}
      />
      <PartnerTextField
        isRequired
        autoComplete="off"
        id={`${id}-name`}
        label={t('field.name')}
        maxLength={PARTNER_NAME_MAX_LENGTH}
        {...getFieldState('name')}
        {...form.register('name')}
      />
      <PartnerKindChoice form={form} id={id} />
      {/* Abroad, the tax code is neither required nor in the form of Vietnam (QT-04). */}
      <PartnerCheckField
        id={`${id}-is-foreign`}
        label={t('form.foreign')}
        {...form.register('isForeign', { deps: ['taxCode'] })}
      />
      <PartnerTaxFields
        form={form}
        id={id}
        identityNo={getFieldState('identityNo')}
        identityNoHint={t('quickAdd.identityNoHint')}
        identityNoPlaceholder={t('quickAdd.identityNoPlaceholder')}
        taxCode={getFieldState('taxCode')}
      />
      <PartnerRoleFields form={form} id={id} {...getFieldState('isCustomer')} />
    </>
  );
};
