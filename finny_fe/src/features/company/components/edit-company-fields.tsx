import { COMPANY_NAME_MAX_LENGTH, COMPANY_SHORT_NAME_MAX_LENGTH } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { SelectOption } from '@mindra-ui';

import { formatCompanyRef } from '../format';
import { CompanyDualRoleField } from './company-dual-role-field';
import { CompanySelectField, CompanyTextField } from './company-form-field';
import styles from './company.module.css';
import { CurrentEvidence } from './current-evidence';

import type { ICompanyDetail, ICompanyEditOptions, IPersonOption } from '@finny/shared';

import type { TEditCompanyApi } from '../use-edit-company';

interface IEditCompanyFieldsProps {
  company: ICompanyDetail;
  options: ICompanyEditOptions;
  edit: TEditCompanyApi;
}

const renderPeople = (people: IPersonOption[]) => [
  <SelectOption key="" value="" />,
  ...people.map(({ id, name }) => (
    <SelectOption key={id} value={id}>
      {name}
    </SelectOption>
  )),
];

/**
 * The fields of "Sửa pháp nhân", in the order of Figma 736:265657. The code, the currency and
 * the regime are read-only; the currency is the company's own, as on its page: it is never edited
 * (S1a, QT-14) and the PATCH carries none. The evidence in use shows under the mark when the company has one.
 */
export const EditCompanyFields = ({ company, options, edit }: IEditCompanyFieldsProps) => {
  const { t } = useTranslation('company');
  const { form, errorText } = edit;
  const current = company.evidences.find(({ isCurrent }) => isCurrent);

  return (
    <div className={styles.formFields}>
      <CompanyTextField
        isRequired
        id="company-code"
        inputProps={{ readOnly: true, value: company.code }}
        label={t('form.code')}
      />
      <CompanyTextField
        id="company-short-name"
        inputProps={{ maxLength: COMPANY_SHORT_NAME_MAX_LENGTH, ...form.register('shortName') }}
        label={t('form.shortName')}
      />
      <CompanyTextField
        isRequired
        isWide
        id="company-name"
        inputProps={{ maxLength: COMPANY_NAME_MAX_LENGTH, ...form.register('name') }}
        label={t('form.name')}
      />
      <CompanyTextField
        id="company-tax-code"
        inputProps={form.register('taxCode')}
        label={t('form.taxCode')}
      />
      <CompanyTextField
        id="company-currency"
        inputProps={{ readOnly: true, value: company.currency }}
        label={t('form.currency')}
      />
      <CompanyTextField
        isWide
        id="company-address"
        inputProps={form.register('address')}
        label={t('form.address')}
      />
      <CompanySelectField
        isRequired
        id="company-parent"
        label={t('form.parent')}
        selectProps={form.register('parentId')}
      >
        <SelectOption value="" />
        {options.parentCompanies.map((parent) => (
          <SelectOption key={parent.id} value={parent.id}>
            {formatCompanyRef(parent)}
          </SelectOption>
        ))}
      </CompanySelectField>
      <CompanyTextField
        id="company-ownership-ratio"
        inputProps={{ inputMode: 'decimal', ...form.register('ownershipRatio') }}
        label={t('form.ownershipRatio')}
      />
      <CompanySelectField
        error={errorText('chiefAccountantId')}
        id="company-chief-accountant"
        label={t('form.chiefAccountant')}
        selectProps={form.register('chiefAccountantId')}
      >
        {renderPeople(options.chiefAccountants)}
      </CompanySelectField>
      <CompanySelectField
        id="company-legal-representative"
        label={t('form.legalRepresentative')}
        selectProps={form.register('legalRepresentativeId')}
      >
        {renderPeople(options.legalRepresentatives)}
      </CompanySelectField>
      <CompanyTextField
        id="company-regime"
        inputProps={{ readOnly: true, value: t(`regime.${company.accountingRegime}`) }}
        label={t('form.regime')}
      />
      <CompanyDualRoleField inputProps={form.register('isDualRoleAllowed')} />
      {current ? <CurrentEvidence evidence={current} /> : null}
    </div>
  );
};
