import {
  COMPANY_ADDRESS_MAX_LENGTH,
  COMPANY_CODE_MAX_LENGTH,
  COMPANY_CODE_PATTERN,
  COMPANY_NAME_MAX_LENGTH,
  COMPANY_SHORT_NAME_MAX_LENGTH,
} from '@finny/shared';
import { useController, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { filterTypedCode } from '@/lib';
import { SelectOption } from '@mindra-ui';

import { formatCompanyRef } from '../format';
import { CompanyDualRoleField } from './company-dual-role-field';
import { CompanyEvidenceField } from './company-evidence-field';
import { CompanyFixedFields } from './company-fixed-fields';
import { CompanySelectField, CompanyTextField } from './company-form-field';
import styles from './company.module.css';
import { OwnershipRatioField } from './ownership-ratio-field';

import type { ICompanyCreateOptions } from '@finny/shared';
import type { UseFormReturn } from 'react-hook-form';

import type { TCreateCompanyFormInput, TCreateCompanyFormValues } from '../schemas';

interface ICreateCompanyFieldsProps {
  form: UseFormReturn<TCreateCompanyFormValues, unknown, TCreateCompanyFormInput>;
  options: ICompanyCreateOptions;
  /** The sentence under a field, already in the user's language. */
  errorText: (name: keyof TCreateCompanyFormInput, label: string) => string | undefined;
  /** The save that failed and the evidence file it sent. */
  evidenceFailure: { error: unknown; file: File | null };
}

/**
 * The fields of "Thêm pháp nhân" in the order of Figma 822:11754. "Kế toán trưởng" is drawn but
 * cannot be chosen: nobody holds that role at a company not yet created, so its hint says to
 * choose later (QT-38).
 */
export const CreateCompanyFields = ({
  form,
  options,
  errorText,
  evidenceFailure,
}: ICreateCompanyFieldsProps) => {
  const { t } = useTranslation('company');
  const isMarked = useWatch({ control: form.control, name: 'isDualRoleAllowed' });
  const { field: evidence } = useController({ control: form.control, name: 'evidenceFile' });
  const code = form.register('code');

  return (
    <div className={styles.formFields}>
      <CompanyTextField
        isRequired
        error={errorText('code', t('form.code'))}
        id="company-code"
        label={t('form.code')}
        inputProps={{
          maxLength: COMPANY_CODE_MAX_LENGTH,
          ...code,
          onChange: (event) => {
            filterTypedCode(event, COMPANY_CODE_PATTERN);
            void code.onChange(event);
          },
        }}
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
        label={t('form.name')}
        inputProps={{
          maxLength: COMPANY_NAME_MAX_LENGTH,
          placeholder: t('form.namePlaceholder'),
          ...form.register('name'),
        }}
      />
      <CompanyTextField
        error={errorText('taxCode', t('form.taxCode'))}
        id="company-tax-code"
        inputProps={form.register('taxCode')}
        label={t('form.taxCode')}
      />
      <CompanyTextField
        error={errorText('address', t('form.address'))}
        id="company-address"
        inputProps={{ maxLength: COMPANY_ADDRESS_MAX_LENGTH, ...form.register('address') }}
        label={t('form.address')}
      />
      <CompanySelectField
        isRequired
        error={errorText('parentId', t('form.parent'))}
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
        error={errorText('ownershipRatio', t('form.ownershipRatio'))}
        inputProps={form.register('ownershipRatio')}
      />
      <CompanyFixedFields />
      <CompanySelectField
        id="company-chief-accountant"
        label={t('form.chiefAccountant')}
        selectProps={{ disabled: true, value: '' }}
      >
        <SelectOption value="">{t('form.chiefAccountantLater')}</SelectOption>
      </CompanySelectField>
      <CompanySelectField
        error={errorText('legalRepresentativeId', t('form.legalRepresentative'))}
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
      <CompanyDualRoleField inputProps={form.register('isDualRoleAllowed')} />
      {isMarked ? (
        <CompanyEvidenceField
          failure={evidenceFailure}
          file={evidence.value}
          label={t('form.evidence')}
          onChange={evidence.onChange}
        />
      ) : null}
    </div>
  );
};
