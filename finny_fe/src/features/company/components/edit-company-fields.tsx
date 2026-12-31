import {
  COMPANY_ADDRESS_MAX_LENGTH,
  COMPANY_NAME_MAX_LENGTH,
  COMPANY_SHORT_NAME_MAX_LENGTH,
} from '@finny/shared';
import { useController, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { SelectOption } from '@mindra-ui';

import { formatCompanyRef } from '../format';
import { ChiefAccountantField } from './chief-accountant-field';
import { CompanyDualRoleField } from './company-dual-role-field';
import { CompanyEvidenceField } from './company-evidence-field';
import { CompanyFixedFields } from './company-fixed-fields';
import { CompanySelectField, CompanyTextField } from './company-form-field';
import styles from './company.module.css';
import { CurrentEvidence } from './current-evidence';
import { OwnershipRatioField } from './ownership-ratio-field';
import { RootParentFields } from './root-parent-fields';

import type { ICompanyDetail, ICompanyEditOptions } from '@finny/shared';

import type { TEditCompanyApi } from '../use-edit-company';

interface IEditCompanyFieldsProps {
  company: ICompanyDetail;
  options: ICompanyEditOptions;
  edit: TEditCompanyApi;
}

/**
 * The fields of "Sửa pháp nhân", in the order of Figma 822:11920. The code, the currency and the
 * regime are read-only: they are never edited (S1a, QT-13, QT-14) and the PATCH carries none. The
 * evidence in use shows under the mark when the company has one, and a marked company takes a new one.
 */
export const EditCompanyFields = ({ company, options, edit }: IEditCompanyFieldsProps) => {
  const { t } = useTranslation('company');
  const { form, errorText } = edit;
  const isMarked = useWatch({ control: form.control, name: 'isDualRoleAllowed' });
  const { field: evidence } = useController({ control: form.control, name: 'evidenceFile' });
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
        error={errorText('name', t('form.name'))}
        id="company-name"
        inputProps={{ maxLength: COMPANY_NAME_MAX_LENGTH, ...form.register('name') }}
        label={t('form.name')}
      />
      <CompanyTextField
        error={errorText('taxCode', t('form.taxCode'))}
        id="company-tax-code"
        inputProps={form.register('taxCode')}
        label={t('form.taxCode')}
      />
      <CompanyTextField
        error={errorText('address')}
        id="company-address"
        inputProps={{ maxLength: COMPANY_ADDRESS_MAX_LENGTH, ...form.register('address') }}
        label={t('form.address')}
      />
      {company.isRoot ? (
        <RootParentFields />
      ) : (
        <>
          <CompanySelectField
            isRequired
            error={errorText('parentId')}
            id="company-parent"
            label={t('form.parent')}
            selectProps={form.register('parentId')}
          >
            <SelectOption value="">{t('form.parentPlaceholder')}</SelectOption>
            {options.parentCompanies.map((parent) => (
              <SelectOption key={parent.id} value={parent.id}>
                {formatCompanyRef(parent)}
              </SelectOption>
            ))}
          </CompanySelectField>
          <OwnershipRatioField
            error={errorText('ownershipRatio')}
            inputProps={form.register('ownershipRatio')}
          />
        </>
      )}
      <CompanyFixedFields />
      <ChiefAccountantField
        company={company}
        error={errorText('chiefAccountantId')}
        people={options.chiefAccountants}
        selectProps={form.register('chiefAccountantId')}
      />
      <CompanySelectField
        error={errorText('legalRepresentativeId')}
        id="company-legal-representative"
        label={t('form.legalRepresentative')}
        selectProps={form.register('legalRepresentativeId')}
      >
        <SelectOption value="">{t('form.legalRepresentativePlaceholder')}</SelectOption>
        {options.legalRepresentatives.map(({ id, name }) => (
          <SelectOption key={id} value={id}>
            {name}
          </SelectOption>
        ))}
      </CompanySelectField>
      <CompanyDualRoleField
        error={errorText('isDualRoleAllowed')}
        inputProps={form.register('isDualRoleAllowed')}
      />
      {current ? <CurrentEvidence evidence={current} /> : null}
      {isMarked ? (
        <CompanyEvidenceField
          failure={edit.evidenceFailure}
          file={evidence.value}
          label={t(current ? 'form.evidenceNew' : 'form.evidence')}
          onChange={evidence.onChange}
        />
      ) : null}
    </div>
  );
};
