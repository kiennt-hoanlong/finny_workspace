import { useTranslation } from 'react-i18next';

import { SelectOption } from '@mindra-ui';

import { CompanySelectField, CompanyTextField } from './company-form-field';

/**
 * "Công ty mẹ" and the ratio of the root company in "Sửa pháp nhân": locked, as UC 4.6 says (4c,
 * QT-15 a). Hoàn Long has no parent and no ratio, and the edit sends none.
 */
export const RootParentFields = () => {
  const { t } = useTranslation('company');

  return (
    <>
      <CompanySelectField
        id="company-parent"
        label={t('form.parent')}
        selectProps={{ disabled: true, value: '' }}
      >
        <SelectOption value="">{t('detail.rootParent')}</SelectOption>
      </CompanySelectField>
      <CompanyTextField
        id="company-ownership-ratio"
        inputProps={{ readOnly: true, value: '' }}
        label={t('form.ownershipRatio')}
      />
    </>
  );
};
