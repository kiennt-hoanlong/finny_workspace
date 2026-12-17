import { COMPANY_CURRENCY, EAccountingRegime } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { CompanyTextField } from './company-form-field';

/**
 * "Đồng tiền hạch toán" and "Chế độ kế toán" of the company dialogs (Figma 822:11754,
 * 822:11920): set by the system and read-only (QT-13, QT-14). The request never carries them.
 */
export const CompanyFixedFields = () => {
  const { t } = useTranslation('company');

  return (
    <>
      <CompanyTextField
        isRequired
        id="company-currency"
        inputProps={{ readOnly: true, value: COMPANY_CURRENCY }}
        label={t('form.currency')}
      />
      <CompanyTextField
        id="company-regime"
        inputProps={{ readOnly: true, value: t(`regime.${EAccountingRegime.Circular99}`) }}
        label={t('form.regime')}
      />
    </>
  );
};
